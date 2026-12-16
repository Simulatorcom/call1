const SIGNALING_URL = "wss://quickcall-signaling.sigmatim720.workers.dev";

const $ = id => document.getElementById(id);
const home = $("home"), call = $("call"), ended = $("ended");
const modal = $("joinModal"), people = $("people");
let ws = null, localStream = null, peerId = null, peers = new Map(), roomId = null;
let micOn = true, camOn = true, speakerOn = true, joined = false, closing = false;
let displayName = "Gast", audioContext = null;
let amAdmin = false;

function toast(message) {
  const el = $("toast"); el.textContent = message; el.classList.remove("hidden");
  clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.add("hidden"), 3200);
}
function show(section) { [home, call, ended].forEach(el => el.classList.add("hidden")); section.classList.remove("hidden"); }
function inviteUrl(id) { return `${location.origin}${location.pathname}?room=${encodeURIComponent(id)}`; }
function initials(name) { return (name || "?").trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase(); }

function addTile(id, name, stream, local=false) {
  let tile = document.getElementById(`tile-${id}`);
  if (!tile) {
  tile = document.createElement("div"); tile.className = "tile"; tile.id = `tile-${id}`;
  const avatar = document.createElement("div"); avatar.className = "avatar"; avatar.textContent = initials(name);
  const label = document.createElement("div"); label.className = "person-name"; label.textContent = local ? `${name} (Du)` : name;
  const state = document.createElement("div"); state.className = "person-state"; state.textContent = "Verbunden";
  tile.append(avatar, label, state); people.append(tile);
  if (local) {
    const cover = document.createElement("div");
    cover.className = "cam-cover";
    cover.style.cssText = "position:absolute;inset:0;background:#000;display:none;z-index:1;";
    tile.appendChild(cover);
  }
  }
  if (stream) {
  let video = tile.querySelector("video");
  if (!video) { video = document.createElement("video"); video.autoplay = true; video.playsInline = true; video.muted = local; tile.append(video); }
  video.srcObject = stream;
  video.classList.remove("hidden");
  const avatar = tile.querySelector(".avatar"); if (avatar) avatar.classList.add("hidden");
  }
  if (amAdmin && id !== "local") addAdminButtonsToTile(tile);
  return tile;
}
function addAdminButtonsToTile(tile) {
  if (tile.querySelector(".admin-btn-row")) return;
  const id = tile.id.replace("tile-", "");
  const row = document.createElement("div");
  row.className = "admin-btn-row";
  row.style.cssText = "position:absolute;top:8px;left:8px;display:flex;gap:5px;z-index:2;";
  const mk = (label, action) => {
    const btn = document.createElement("button");
    btn.textContent = label;
    btn.style.cssText = "font-size:10px;padding:4px 7px;border-radius:7px;border:1px solid #34415b;background:#0a1020cc;color:#fff;cursor:pointer;";
    btn.onclick = () => send({ type: "admin-action", target: id, action });
    return btn;
  };
  row.append(mk("🎙", "mute"), mk("🔇", "unmute"), mk("📷", "cam_on"), mk("📵", "cam_off"));
  tile.appendChild(row);
}
function updateTileMedia(id, videoOn, audioOn) {
  const tile = document.getElementById(`tile-${id}`);
  if (!tile) return;
  const state = tile.querySelector(".person-state");
  if (state) state.textContent = `${audioOn ? "🎙" : "🔇"} ${videoOn ? "📷" : "—"}`;
}
function removeTile(id) { const el = document.getElementById(`tile-${id}`); if (el) el.remove(); }

function showCover(on) {
  const tile = document.getElementById("tile-local");
  if (!tile) return;
  let cover = tile.querySelector(".cam-cover");
  if (!cover) {
  cover = document.createElement("div");
  cover.className = "cam-cover";
  cover.style.cssText = "position:absolute;inset:0;background:#000;display:none;z-index:1;";
  tile.appendChild(cover);
  }
  cover.style.display = on ? "block" : "none";
}
function applyRemoteCover(peerId, videoOn) {
  const tile = document.getElementById(`tile-${peerId}`);
  if (!tile) return;
  let cover = tile.querySelector(".cam-cover");
  if (!cover) {
  cover = document.createElement("div");
  cover.className = "cam-cover";
  cover.style.cssText = "position:absolute;inset:0;background:#000;display:none;z-index:1;";
  tile.appendChild(cover);
  }
  cover.style.display = videoOn ? "none" : "block";
}

async function startRoom(id, name) {
  if (SIGNALING_URL.includes("YOUR-WORKER")) {
  toast("Bitte zuerst die Worker-Adresse in site/app.js eintragen."); return;
  }
  roomId = id; displayName = name || "Gast"; closing = false;
  show(call); $("roomTitle").textContent = "Dein Gruppenanruf"; $("status").textContent = "Mikrofon und Kamera werden gestartet …";
  try {
  localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: { facingMode: "user" } });
  } catch (err) {
  try { localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false }); toast("Kamera nicht verfügbar – du bist nur mit Ton dabei."); }
  catch { show(home); toast("Mikrofon-Zugriff wurde nicht erlaubt oder ist nicht verfügbar."); return; }
  }
  camOn = localStream.getVideoTracks().length > 0;
  addTile("local", displayName, localStream, true);
  updateMedia();
  connectSocket();
}
function connectSocket() {
  const url = `${SIGNALING_URL.replace(/\/$/,"")}/room/${roomId}`;
  ws = new WebSocket(url);
  ws.onopen = () => ws.send(JSON.stringify({ type:"join", name:displayName }));
  ws.onmessage = async event => {
  let msg; try { msg = JSON.parse(event.data); } catch { return; }
  if (msg.type === "full") { toast(msg.message || "Der Raum ist voll."); cleanup(false); show(home); return; }
  if (msg.type === "joined") {
  joined = true; peerId = msg.peerId; amAdmin = !!msg.youAreAdmin;
  $("status").textContent = `Du bist dabei · ${msg.peers.length + 1}/5 Personen`;
  for (const p of msg.peers) createPeer(p.peerId, p.name, true);
  $("copyBtn").dataset.url = inviteUrl(roomId);
  } else if (msg.type === "peer-joined") {
  createPeer(msg.peer.peerId, msg.peer.name, false);
  updateCount();
  } else if (msg.type === "offer" || msg.type === "answer" || msg.type === "ice") {
  await handleSignal(msg);
  } else if (msg.type === "peer-left") {
  closePeer(msg.peerId); updateCount();
  } else if (msg.type === "peer-media") {
  applyRemoteCover(msg.peerId, msg.video);
  updateTileMedia(msg.peerId, msg.video, msg.audio);
  } else if (msg.type === "admin-control") {
  applyAdminControl(msg.action, msg.by);
  } else if (msg.type === "admin-notice") {
  toast(`${msg.by} (Admin): ${actionLabel(msg.action)}`);
  }
  };
  ws.onclose = () => { if (!closing) { $("status").textContent = "Verbindung getrennt"; toast("Die Verbindung zum Anruf wurde getrennt."); } };
  ws.onerror = () => toast("Verbindungsfehler. Prüfe deine Internetverbindung.");
}
function send(data) { if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data)); }

function actionLabel(a) {
  return ({ mute: "Mikro aus", unmute: "Mikro an", cam_on: "Kamera an", cam_off: "Kamera aus" })[a] || a;
}
function applyAdminControl(action, by) {
  if (action === "mute") { micOn = false; localStream.getAudioTracks().forEach(t => t.enabled = false); }
  if (action === "unmute") { micOn = true; localStream.getAudioTracks().forEach(t => t.enabled = true); }
  if (action === "cam_off") { camOn = false; showCover(true); }
  if (action === "cam_on") { camOn = true; showCover(false); }
  updateMedia();
  toast(`${by} (Admin) hat dein Gerät umgeschaltet: ${actionLabel(action)}`);
}

function createPeer(id, name, initiator) {
  if (peers.has(id)) return peers.get(id);
  const pc = new RTCPeerConnection({ iceServers: [{ urls:"stun:stun.l.google.com:19302" }, { urls:"stun:stun1.l.google.com:19302" }] });
  const entry = { pc, name, stream: new MediaStream() }; peers.set(id, entry);
  localStream.getTracks().forEach(track => pc.addTrack(track, localStream));
  pc.ontrack = event => {
  const stream = event.streams[0];
  if (stream) addTile(id, name, stream);
  else { entry.stream.addTrack(event.track); addTile(id, name, entry.stream); }
  };
  pc.onicecandidate = event => { if (event.candidate) send({ type:"ice", to:id, payload:event.candidate }); };
  pc.onconnectionstatechange = () => {
  if (["failed","closed"].includes(pc.connectionState)) { closePeer(id); updateCount(); }
  };
  if (initiator) {
  pc.createOffer().then(offer => pc.setLocalDescription(offer)).then(() => {
  send({ type:"offer", to:id, payload:pc.localDescription });
  }).catch(() => toast("Verbindung konnte nicht gestartet werden."));
  }
  return entry;
}
async function handleSignal(msg) {
  let entry = peers.get(msg.from);
  if (!entry) entry = createPeer(msg.from, msg.name || "Gast", false);
  const pc = entry.pc;
  try {
  if (msg.type === "offer") {
  await pc.setRemoteDescription(msg.payload);
  const answer = await pc.createAnswer(); await pc.setLocalDescription(answer);
  send({ type:"answer", to:msg.from, payload:pc.localDescription });
  } else if (msg.type === "answer") {
  await pc.setRemoteDescription(msg.payload);
  } else if (msg.type === "ice") {
  if (msg.payload) await pc.addIceCandidate(msg.payload);
  }
  } catch (e) { console.warn("WebRTC signaling:", e); }
}
function closePeer(id) {
  const entry = peers.get(id); if (entry) { entry.pc.close(); peers.delete(id); }
  removeTile(id);
}
function updateCount() {
  const count = peers.size + 1;
  $("status").textContent = `Du bist dabei · ${count}/5 Personen`;
}
function updateMedia() {
  send({ type:"media", audio:micOn, video:camOn });
  $("micBtn").classList.toggle("off", !micOn); $("micBtn").querySelector("small").textContent = micOn ? "Mikro an" : "Mikro aus";
  $("camBtn").classList.toggle("off", !camOn); $("camBtn").querySelector("small").textContent = camOn ? "Kamera an" : "Kamera aus";
  $("speakerBtn").classList.toggle("off", !speakerOn); $("speakerBtn").querySelector("small").textContent = speakerOn ? "Ton an" : "Ton aus";
  document.querySelectorAll(".tile video").forEach(v => { if (!v.muted || v.id !== "local-video") v.muted = !speakerOn || v === document.querySelector("#tile-local video"); });
}
function cleanup(notify=true) {
  closing = true;
  if (notify) send({ type:"leave" });
  if (ws) { try { ws.close(); } catch {} ws = null; }
  for (const id of [...peers.keys()]) closePeer(id);
  if (localStream) { localStream.getTracks().forEach(t => t.stop()); localStream = null; }
  people.innerHTML = ""; joined = false; peerId = null; roomId = null; amAdmin = false;
}

$("createBtn").onclick = async () => {
  const res = await fetch("https://quickcall-signaling.sigmatim720.workers.dev/api/rooms", { method: "POST" });
  const data = await res.json();
  if (!data.id) { toast("Raum konnte nicht erstellt werden."); return; }
  history.replaceState({}, "", `?room=${data.id}`);
  modal.classList.remove("hidden"); $("nameInput").value = "";
};
$("yesBtn").onclick = () => {
  const id = new URLSearchParams(location.search).get("room");
  if (!id) return;
  modal.classList.add("hidden"); startRoom(id, $("nameInput").value.trim() || "Gast");
};
$("noBtn").onclick = () => { modal.classList.add("hidden"); history.replaceState({}, "", location.pathname); show(home); };
$("copyBtn").onclick = async () => {
  try { await navigator.clipboard.writeText(inviteUrl(roomId)); toast("Einladungslink kopiert!"); }
  catch { prompt("Kopiere diesen Einladungslink:", inviteUrl(roomId)); }
};
$("micBtn").onclick = () => { if (!localStream) return; micOn = !micOn; localStream.getAudioTracks().forEach(t => t.enabled = micOn); updateMedia(); };
$("camBtn").onclick = () => { if (!localStream) return; camOn = !camOn; showCover(!camOn); updateMedia(); };
$("speakerBtn").onclick = () => { speakerOn = !speakerOn; updateMedia(); };
$("leaveBtn").onclick = () => { cleanup(true); show(ended); history.replaceState({}, "", location.pathname); };
$("homeBtn").onclick = () => show(home);

const incomingRoom = new URLSearchParams(location.search).get("room");
if (incomingRoom && /^[a-zA-Z0-9_-]{6,80}$/.test(incomingRoom)) {
  modal.classList.remove("hidden");
  $("modalTitle").textContent = "Möchtest du diesem Anruf beitreten?";
}
