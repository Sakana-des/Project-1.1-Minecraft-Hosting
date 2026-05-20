// Connect to Socket.io backend
const socket = io();

// DOM Elements
const badgeGame = document.getElementById('badge-game');
const badgeTunnel = document.getElementById('badge-tunnel');

const btnStartGame = document.getElementById('btn-start-game');
const btnStopGame = document.getElementById('btn-stop-game');
const btnStartTunnel = document.getElementById('btn-start-tunnel');
const btnStopTunnel = document.getElementById('btn-stop-tunnel');

const tunnelClaimSection = document.getElementById('tunnel-claim-section');
const btnClaimLink = document.getElementById('btn-claim-link');

const tunnelAddressSection = document.getElementById('tunnel-address-section');
const tunnelAddressIp = document.getElementById('tunnel-address-ip');
const btnCopyAddress = document.getElementById('btn-copy-address');

const tunnelOfflineSection = document.getElementById('tunnel-offline-section');

const cpuProgress = document.getElementById('cpu-progress');
const cpuVal = document.getElementById('cpu-val');
const ramProgress = document.getElementById('ram-progress');
const ramVal = document.getElementById('ram-val');
const ramUsed = document.getElementById('ram-used');
const ramTotal = document.getElementById('ram-total');

const consoleLogs = document.getElementById('console-logs');
const consoleInput = document.getElementById('console-input');
const btnSendCommand = document.getElementById('btn-send-command');
const btnClearConsole = document.getElementById('btn-clear-console');

const configForm = document.getElementById('config-form');
const cfgRam = document.getElementById('cfg-ram');
const cfgGameType = document.getElementById('cfg-game-type');
const cfgMcVersion = document.getElementById('cfg-mc-version');
const cfgJar = document.getElementById('cfg-jar');
const mcVersionGroup = document.getElementById('mc-version-group');

// Log maximum capacity
const MAX_LOG_LINES = 1000;

// Socket Event: Status Update
socket.on('statusUpdate', (status) => {
  updateGameStatus(status.gameStatus);
  updateTunnelStatus(status.playitStatus, status.playitClaimUrl, status.playitTunnelAddress);
  
  if (status.config) {
    applyConfigValues(status.config);
  }
});

// Socket Event: Resource Update
socket.on('resourcesUpdate', (data) => {
  // Update CPU Gauge
  cpuVal.textContent = `${data.cpu}%`;
  cpuProgress.style.background = `conic-gradient(var(--primary) ${data.cpu * 3.6}deg, var(--dark-gray) 0deg)`;
  
  // Update RAM Gauge
  ramVal.textContent = `${data.ram}%`;
  ramProgress.style.background = `conic-gradient(var(--accent) ${data.ram * 3.6}deg, var(--dark-gray) 0deg)`;
  
  ramUsed.textContent = data.ramUsedGb;
  ramTotal.textContent = data.ramTotalGb;
});

// Socket Event: Console Log
socket.on('consoleLog', (logData) => {
  appendLog(logData.source, logData.message, logData.timestamp);
});

// Socket Event: Config Updated
socket.on('configUpdated', (config) => {
  applyConfigValues(config);
  appendLog('system', 'Configuration updated successfully.');
});

// Helper: Update Game Server Status UI
function updateGameStatus(status) {
  badgeGame.className = 'badge';
  
  if (status === 'online') {
    badgeGame.classList.add('status-online');
    badgeGame.querySelector('span').textContent = 'Game Server: Online';
    btnStartGame.disabled = true;
    btnStopGame.disabled = false;
    consoleInput.disabled = false;
    btnSendCommand.disabled = false;
  } else if (status === 'starting') {
    badgeGame.classList.add('status-starting');
    badgeGame.querySelector('span').textContent = 'Game Server: Starting...';
    btnStartGame.disabled = true;
    btnStopGame.disabled = false;
    consoleInput.disabled = true;
    btnSendCommand.disabled = true;
  } else if (status === 'stopping') {
    badgeGame.classList.add('status-starting');
    badgeGame.querySelector('span').textContent = 'Game Server: Stopping...';
    btnStartGame.disabled = true;
    btnStopGame.disabled = true;
    consoleInput.disabled = true;
    btnSendCommand.disabled = true;
  } else {
    badgeGame.classList.add('status-offline');
    badgeGame.querySelector('span').textContent = 'Game Server: Offline';
    btnStartGame.disabled = false;
    btnStopGame.disabled = true;
    consoleInput.disabled = true;
    btnSendCommand.disabled = true;
  }
}

// Helper: Update Tunnel Status UI
function updateTunnelStatus(status, claimUrl, address) {
  badgeTunnel.className = 'badge';
  
  // Update badges
  if (status === 'online') {
    badgeTunnel.classList.add('status-online');
    badgeTunnel.querySelector('span').textContent = 'Tunnel: Active';
    btnStartTunnel.disabled = true;
    btnStopTunnel.disabled = false;
  } else if (status === 'starting') {
    badgeTunnel.classList.add('status-starting');
    badgeTunnel.querySelector('span').textContent = 'Tunnel: Starting...';
    btnStartTunnel.disabled = true;
    btnStopTunnel.disabled = false;
  } else {
    badgeTunnel.classList.add('status-offline');
    badgeTunnel.querySelector('span').textContent = 'Tunnel: Offline';
    btnStartTunnel.disabled = false;
    btnStopTunnel.disabled = true;
  }

  // Update panels based on tunnel state
  if (status === 'offline') {
    tunnelOfflineSection.classList.remove('hidden');
    tunnelClaimSection.classList.add('hidden');
    tunnelAddressSection.classList.add('hidden');
  } else {
    tunnelOfflineSection.classList.add('hidden');
    
    if (claimUrl) {
      tunnelClaimSection.classList.remove('hidden');
      btnClaimLink.href = claimUrl;
      tunnelAddressSection.classList.add('hidden');
    } else if (address) {
      tunnelClaimSection.classList.add('hidden');
      tunnelAddressSection.classList.remove('hidden');
      tunnelAddressIp.value = address;
    } else {
      // Starting but no link/address yet
      tunnelOfflineSection.classList.remove('hidden');
      tunnelOfflineSection.querySelector('.offline-placeholder-text').innerHTML = `
        <i class="fa-solid fa-spinner fa-spin" style="color: var(--primary);"></i><br>
        Menghubungkan ke tunnel...
      `;
    }
  }
}

// Helper: Apply Configuration values to inputs
function applyConfigValues(config) {
  cfgRam.value = config.allocatedRamGb;
  cfgGameType.value = config.gameType;
  cfgMcVersion.value = config.minecraftVersion || '1.20.4';
  cfgJar.value = config.serverJarName;
  
  if (config.gameType === 'minecraft') {
    mcVersionGroup.classList.remove('hidden');
  } else {
    mcVersionGroup.classList.add('hidden');
  }
}

// Helper: Append log line to console
function appendLog(source, message, timestamp) {
  const line = document.createElement('div');
  line.className = `log-line ${source}`;
  
  // Format log with source and timestamp
  const timeSpan = `<span style="color: var(--text-muted); font-size: 11px;">[${timestamp}]</span>`;
  const sourceSpan = `<span style="font-weight: 600;">[${source.toUpperCase()}]</span>`;
  
  line.innerHTML = `${timeSpan} ${sourceSpan} ${escapeHtml(message)}`;
  
  consoleLogs.appendChild(line);
  
  // Keep logs within limit
  while (consoleLogs.children.length > MAX_LOG_LINES) {
    consoleLogs.removeChild(consoleLogs.firstChild);
  }
  
  // Scroll to bottom
  consoleLogs.scrollTop = consoleLogs.scrollHeight;
}

// Helper: Escape HTML to prevent injection
function escapeHtml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Control Action Triggers
btnStartGame.addEventListener('click', () => {
  socket.emit('startGame');
});

btnStopGame.addEventListener('click', () => {
  socket.emit('stopGame');
});

btnStartTunnel.addEventListener('click', () => {
  socket.emit('startPlayit');
});

btnStopTunnel.addEventListener('click', () => {
  socket.emit('stopPlayit');
});

// Clear Console
btnClearConsole.addEventListener('click', () => {
  consoleLogs.innerHTML = '';
  appendLog('system', 'Console cleared.');
});

// Copy Tunnel Address
btnCopyAddress.addEventListener('click', () => {
  tunnelAddressIp.select();
  tunnelAddressIp.setSelectionRange(0, 99999); // For mobile devices
  navigator.clipboard.writeText(tunnelAddressIp.value)
    .then(() => {
      // Dynamic button feedback
      const icon = btnCopyAddress.querySelector('i');
      icon.className = 'fa-solid fa-check';
      icon.style.color = 'var(--success)';
      
      appendLog('system', 'Tunnel address copied to clipboard!');
      
      setTimeout(() => {
        icon.className = 'fa-regular fa-copy';
        icon.style.color = '';
      }, 2000);
    })
    .catch((err) => {
      console.error('Failed to copy text: ', err);
    });
});

// Command Input
function sendCommand() {
  const command = consoleInput.value.trim();
  if (command) {
    socket.emit('sendConsoleCommand', command);
    consoleInput.value = '';
  }
}

btnSendCommand.addEventListener('click', sendCommand);
consoleInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    sendCommand();
  }
});

// Game Type settings visibility toggle
cfgGameType.addEventListener('change', (e) => {
  if (e.target.value === 'minecraft') {
    mcVersionGroup.classList.remove('hidden');
    cfgJar.value = 'paper.jar';
  } else {
    mcVersionGroup.classList.add('hidden');
  }
});

// Config Form Submit
configForm.addEventListener('submit', (e) => {
  e.preventDefault();
  
  const updatedConfig = {
    allocatedRamGb: parseInt(cfgRam.value),
    gameType: cfgGameType.value,
    minecraftVersion: cfgMcVersion.value,
    serverJarName: cfgJar.value
  };
  
  fetch('/api/config', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(updatedConfig)
  })
  .then(res => res.json())
  .then(data => {
    if (data.success) {
      appendLog('system', 'Config saved on server.');
    } else {
      appendLog('system', `Failed to save config: ${data.error}`);
    }
  })
  .catch(err => {
    appendLog('system', `Config update error: ${err.message}`);
  });
});
