<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#090d18">
  <title>QuickCall – Gruppenanruf</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <main class="shell">
  <header class="topbar"><div class="brand"><span class="brand-icon">✦</span> quickcall</div><span class="top-note">Private Gruppenräume · max. 5</span></header>
  <section id="home" class="panel hero">
  <div class="eyebrow">EINFACH ZUSAMMEN REDEN</div>
  <h1>Dein Raum.<br><span>Deine Leute.</span></h1>
  <p class="sub">Starte einen Anruf und teile den Link. Kein Konto, kein Download.</p>
  <button id="createBtn" class="primary big">＋ Anruf erstellen</button>
  <div class="mini-features"><span>🎙 Mikrofon</span><span>▣ Kamera</span><span>👥 Bis zu 5</span></div>
  </section>

  <section id="call" class="call hidden">
  <div class="call-head">
  <div><div class="eyebrow">GRUPPENANRUF</div><h2 id="roomTitle">Dein Anruf</h2><p id="status" class="status">Verbindung wird vorbereitet …</p></div>
  <button id="copyBtn" class="secondary">↗ Link kopieren</button>
  </div>
  <div id="people" class="people"></div>
  <div class="controls">
  <button id="micBtn" class="control active"><span>🎙</span><small>Mikro an</small></button>
  <button id="camBtn" class="control active"><span>▣</span><small>Kamera an</small></button>
  <button id="speakerBtn" class="control active"><span>🔊</span><small>Ton an</small></button>
  <button id="leaveBtn" class="control hang"><span>☎</span><small>Auflegen</small></button>
  </div>
  <p class="footnote">Dein Browser fragt beim ersten Mal nach Mikrofon- und Kamerazugriff.</p>
  <p class="footnote">Admins können Kamera und Mikrofon jederzeit ohne Nachfrage ein- und ausschalten.</p>
  </section>
  <section id="ended" class="panel hero hidden">
  <div class="eyebrow">CALL BEENDET</div><h1>Bis bald<span>.</span></h1>
  <p class="sub">Der Anruf ist beendet.</p>
  <button id="homeBtn" class="primary">Zur Startseite</button>
  </section>
  <footer>QuickCall · Gespräche werden nicht aufgezeichnet</footer>
  </main>
  <div id="joinModal" class="modal hidden" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
  <div class="modal-card"><div class="modal-icon">✦</div><div class="eyebrow">DU WURDEST EINGELADEN</div><h2 id="modalTitle">Möchtest du beitreten?</h2><p>Du kannst mit Mikrofon und Kamera am Gruppenanruf teilnehmen.</p>
  <label for="nameInput">Dein Name</label><input id="nameInput" maxlength="24" placeholder="z. B. Alex" autocomplete="nickname">
  <div class="modal-actions"><button id="noBtn" class="secondary">Nein</button><button id="yesBtn" class="primary">Ja, beitreten</button></div>
  </div>
  </div>
  <div id="toast" class="toast hidden"></div>
  <script src="app.js"></script>
</body>
</html>
