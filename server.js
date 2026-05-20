const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');
const fs = require('fs');
const { spawn, exec } = require('child_process');
const os = require('os');
const https = require('https');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

const PORT = process.env.PORT || 3000;
const WORKSPACE_DIR = __dirname;
const CONFIG_FILE = path.join(WORKSPACE_DIR, 'config.json');

// Default Config
let config = {
  gameType: 'minecraft',
  serverJarName: 'paper.jar',
  allocatedRamGb: 2,
  playitVersion: 'v0.15.26',
  minecraftVersion: '1.20.4',
  serverPort: 25565
};

// Load existing config if exists
if (fs.existsSync(CONFIG_FILE)) {
  try {
    config = { ...config, ...JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')) };
  } catch (err) {
    console.error('Error loading config.json, using defaults:', err);
  }
} else {
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf8');
}

// Global process references
let gameProcess = null;
let playitProcess = null;
let gameStatus = 'offline'; // offline, starting, online, stopping
let playitStatus = 'offline'; // offline, starting, online
let playitClaimUrl = null;
let playitTunnelAddress = null;

// Static files
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

// API Endpoints
app.get('/api/status', (req, res) => {
  res.json({
    gameStatus,
    playitStatus,
    playitClaimUrl,
    playitTunnelAddress,
    config,
    javaInstalled: isJavaInstalled()
  });
});

app.post('/api/config', (req, res) => {
  try {
    config = { ...config, ...req.body };
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf8');
    io.emit('configUpdated', config);
    res.json({ success: true, config });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Helper: Check if Java is installed
let cachedJavaCheck = null;
function isJavaInstalled() {
  if (cachedJavaCheck !== null) return cachedJavaCheck;
  try {
    // Synchronous execution check
    const { execSync } = require('child_process');
    execSync('java -version', { stdio: 'ignore' });
    cachedJavaCheck = true;
    return true;
  } catch (e) {
    cachedJavaCheck = false;
    return false;
  }
}

// Helper: Download a file
function downloadFile(url, destPath) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(destPath);
    https.get(url, (response) => {
      if (response.statusCode === 302 || response.statusCode === 301) {
        // Handle redirect
        downloadFile(response.headers.location, destPath).then(resolve).catch(reject);
        return;
      }
      if (response.statusCode !== 200) {
        reject(new Error(`Failed to download file: status code ${response.statusCode}`));
        return;
      }
      response.pipe(file);
      file.on('finish', () => {
        file.close();
        resolve();
      });
    }).on('error', (err) => {
      fs.unlink(destPath, () => {});
      reject(err);
    });
  });
}

// Download Playit CLI if not present
function getPlayitBinaryPath() {
  const isWin = os.platform() === 'win32';
  return path.join(WORKSPACE_DIR, isWin ? 'playit.exe' : 'playit');
}

async function ensurePlayitBinary() {
  const binaryPath = getPlayitBinaryPath();
  if (fs.existsSync(binaryPath)) return binaryPath;

  const isWin = os.platform() === 'win32';
  const url = isWin
    ? `https://github.com/playit-cloud/playit-agent/releases/download/${config.playitVersion}/playit-windows-x86_64.exe`
    : `https://github.com/playit-cloud/playit-agent/releases/download/${config.playitVersion}/playit-linux-amd64`;

  logToConsole('system', `Downloading Playit.gg binary for ${os.platform()}...`);
  await downloadFile(url, binaryPath);
  
  if (!isWin) {
    // chmod +x on linux
    fs.chmodSync(binaryPath, '755');
  }
  logToConsole('system', 'Playit.gg binary downloaded successfully.');
  return binaryPath;
}

// Download PaperMC (Minecraft Server) Jar
async function downloadMinecraftServer() {
  const jarPath = path.join(WORKSPACE_DIR, config.serverJarName);
  if (fs.existsSync(jarPath)) {
    logToConsole('system', `Server jar already exists: ${config.serverJarName}`);
    return;
  }

  logToConsole('system', `Fetching latest PaperMC build for Minecraft ${config.minecraftVersion}...`);
  
  return new Promise((resolve, reject) => {
    const apiURL = `https://api.papermc.io/v2/projects/paper/versions/${config.minecraftVersion}`;
    https.get(apiURL, { headers: { 'User-Agent': 'node.js' } }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', async () => {
        try {
          const versionInfo = JSON.parse(data);
          if (!versionInfo.builds || versionInfo.builds.length === 0) {
            throw new Error(`No builds found for version ${config.minecraftVersion}`);
          }
          const latestBuild = versionInfo.builds[versionInfo.builds.length - 1];
          const downloadURL = `https://api.papermc.io/v2/projects/paper/versions/${config.minecraftVersion}/builds/${latestBuild}/downloads/paper-${config.minecraftVersion}-${latestBuild}.jar`;
          
          logToConsole('system', `Downloading PaperMC build #${latestBuild} from ${downloadURL}...`);
          await downloadFile(downloadURL, jarPath);
          logToConsole('system', 'Minecraft Server downloaded successfully.');
          
          // Auto-accept EULA
          const eulaPath = path.join(WORKSPACE_DIR, 'eula.txt');
          fs.writeFileSync(eulaPath, 'eula=true\n', 'utf8');
          logToConsole('system', 'Auto-accepted EULA (wrote eula=true to eula.txt)');
          
          resolve();
        } catch (err) {
          logToConsole('system', `Error downloading PaperMC: ${err.message}`);
          reject(err);
        }
      });
    }).on('error', (err) => {
      logToConsole('system', `API error: ${err.message}`);
      reject(err);
    });
  });
}

// Stream Logs to Console
function logToConsole(source, message) {
  const cleanMessage = message.toString().trim();
  if (cleanMessage) {
    io.emit('consoleLog', { source, message: cleanMessage, timestamp: new Date().toLocaleTimeString() });
    console.log(`[${source.toUpperCase()}] ${cleanMessage}`);
  }
}

// Playit.gg Tunnel Management
async function startPlayit() {
  if (playitProcess) return;

  try {
    const binaryPath = await ensurePlayitBinary();
    playitStatus = 'starting';
    io.emit('statusUpdate', { playitStatus });

    logToConsole('playit', 'Starting Playit.gg tunnel agent...');

    playitProcess = spawn(binaryPath, ['--no-gui'], { cwd: WORKSPACE_DIR });

    playitProcess.stdout.on('data', (data) => {
      const line = data.toString();
      logToConsole('playit', line);

      // Detect Claim URL
      // Look for claim URL patterns (e.g. playit.gg/claim/xxxx-xxxx or visit: ...)
      if (line.includes('playit.gg/claim/')) {
        const match = line.match(/https:\/\/playit\.gg\/claim\/[a-zA-Z0-9-]+/);
        if (match) {
          playitClaimUrl = match[0];
          io.emit('statusUpdate', { playitClaimUrl });
          logToConsole('system', `🔥 Playit Claim URL detected! Go to: ${playitClaimUrl}`);
        }
      }

      // Detect Registered Tunnel/Address
      if (line.includes('.playit.gg') || line.includes('tunnel address')) {
        const match = line.match(/[a-zA-Z0-9-]+\.playit\.gg(:[0-9]+)?/);
        if (match) {
          playitTunnelAddress = match[0];
          io.emit('statusUpdate', { playitTunnelAddress });
        }
      }

      if (line.includes('running') || line.includes('connected') || line.includes('Tunnel established')) {
        playitStatus = 'online';
        io.emit('statusUpdate', { playitStatus });
      }
    });

    playitProcess.stderr.on('data', (data) => {
      logToConsole('playit-err', data.toString());
    });

    playitProcess.on('close', (code) => {
      logToConsole('playit', `Playit process exited with code ${code}`);
      playitProcess = null;
      playitStatus = 'offline';
      playitClaimUrl = null;
      playitTunnelAddress = null;
      io.emit('statusUpdate', { playitStatus, playitClaimUrl, playitTunnelAddress });
    });
  } catch (err) {
    logToConsole('system', `Failed to start Playit: ${err.message}`);
    playitStatus = 'offline';
    io.emit('statusUpdate', { playitStatus });
  }
}

function stopPlayit() {
  if (playitProcess) {
    logToConsole('playit', 'Stopping Playit.gg...');
    playitProcess.kill('SIGINT');
  }
}

// Game Server Management
async function startGameServer() {
  if (gameProcess) return;

  if (!isJavaInstalled()) {
    logToConsole('system', '❌ ERROR: Java is NOT installed or not on the system PATH. Please install Java (JDK 17 or higher for modern Minecraft) to run the server.');
    return;
  }

  try {
    const jarPath = path.join(WORKSPACE_DIR, config.serverJarName);
    if (!fs.existsSync(jarPath)) {
      logToConsole('system', 'Game server file missing. Downloading PaperMC server jar first...');
      await downloadMinecraftServer();
    }

    gameStatus = 'starting';
    io.emit('statusUpdate', { gameStatus });

    const memoryParamXms = `-Xms${config.allocatedRamGb}G`;
    const memoryParamXmx = `-Xmx${config.allocatedRamGb}G`;
    
    logToConsole('game', `Launching game server with command: java ${memoryParamXms} ${memoryParamXmx} -jar ${config.serverJarName} nogui`);

    gameProcess = spawn('java', [
      memoryParamXms,
      memoryParamXmx,
      '-jar',
      config.serverJarName,
      'nogui'
    ], { cwd: WORKSPACE_DIR });

    gameProcess.stdout.on('data', (data) => {
      const line = data.toString();
      logToConsole('game', line);

      // Detect Minecraft Server Fully Loaded
      if (line.includes('Done (') || line.includes('For help, type "help"')) {
        gameStatus = 'online';
        io.emit('statusUpdate', { gameStatus });
      }
    });

    gameProcess.stderr.on('data', (data) => {
      logToConsole('game-err', data.toString());
    });

    gameProcess.on('close', (code) => {
      logToConsole('game', `Game server process exited with code ${code}`);
      gameProcess = null;
      gameStatus = 'offline';
      io.emit('statusUpdate', { gameStatus });
    });
  } catch (err) {
    logToConsole('system', `Failed to start game server: ${err.message}`);
    gameStatus = 'offline';
    io.emit('statusUpdate', { gameStatus });
  }
}

function stopGameServer() {
  if (gameProcess) {
    gameStatus = 'stopping';
    io.emit('statusUpdate', { gameStatus });
    logToConsole('game', 'Sending stop command to game server...');
    gameProcess.stdin.write('stop\n');
    
    // Fallback kill after 15 seconds if it doesn't close cleanly
    setTimeout(() => {
      if (gameProcess) {
        logToConsole('system', 'Force killing game server (timeout reached)...');
        gameProcess.kill('SIGKILL');
      }
    }, 15000);
  }
}

function sendGameCommand(command) {
  if (gameProcess) {
    gameProcess.stdin.write(command + '\n');
    logToConsole('user-command', `> ${command}`);
  } else {
    logToConsole('system', 'Cannot send command: Game server is offline.');
  }
}

// WebSocket connection handling
io.on('connection', (socket) => {
  logToConsole('system', 'New dashboard client connected.');

  // Send current status immediately
  socket.emit('statusUpdate', {
    gameStatus,
    playitStatus,
    playitClaimUrl,
    playitTunnelAddress,
    config,
    javaInstalled: isJavaInstalled()
  });

  socket.on('startGame', () => {
    startGameServer();
  });

  socket.on('stopGame', () => {
    stopGameServer();
  });

  socket.on('startPlayit', () => {
    startPlayit();
  });

  socket.on('stopPlayit', () => {
    stopPlayit();
  });

  socket.on('downloadServer', async () => {
    try {
      await downloadMinecraftServer();
    } catch (err) {
      logToConsole('system', `Failed download: ${err.message}`);
    }
  });

  socket.on('sendConsoleCommand', (command) => {
    sendGameCommand(command);
  });
});

// Resource monitoring helper
let previousCpuUsage = { idle: 0, total: 0 };
function getCpuUsage() {
  const cpus = os.cpus();
  let user = 0;
  let nice = 0;
  let sys = 0;
  let idle = 0;
  let irq = 0;

  for (let cpu of cpus) {
    user += cpu.times.user;
    nice += cpu.times.nice;
    sys += cpu.times.sys;
    idle += cpu.times.idle;
    irq += cpu.times.irq;
  }

  const total = user + nice + sys + idle + irq;
  
  const diffIdle = idle - previousCpuUsage.idle;
  const diffTotal = total - previousCpuUsage.total;
  
  previousCpuUsage = { idle, total };
  
  if (diffTotal === 0) return 0;
  
  return Math.round((1 - (diffIdle / diffTotal)) * 100);
}

// Resource Usage Monitoring Loop (every 2 seconds)
setInterval(() => {
  const cpuPercent = getCpuUsage();
  
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMem = totalMem - freeMem;
  const ramPercent = Math.round((usedMem / totalMem) * 100);

  io.emit('resourcesUpdate', {
    cpu: cpuPercent,
    ram: ramPercent,
    ramUsedGb: (usedMem / (1024 ** 3)).toFixed(2),
    ramTotalGb: (totalMem / (1024 ** 3)).toFixed(2)
  });
}, 2000);

// Graceful Shutdown
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

function shutdown() {
  console.log('Shutting down server...');
  stopGameServer();
  stopPlayit();
  setTimeout(() => {
    process.exit(0);
  }, 1000);
}

// Start HTTP Server
server.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(`🎮 Game Server Tunnel Portal is running on http://localhost:${PORT}`);
  console.log(`=======================================================`);
});
