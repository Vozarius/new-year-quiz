(function () {
  'use strict';
  var address = document.getElementById('address'), start = document.getElementById('start'), exit = document.getElementById('exit'), back = document.getElementById('back'), gameBack = document.getElementById('game-back');
  var home = document.getElementById('home'), lobby = document.getElementById('lobby'), game = document.getElementById('game'), status = document.getElementById('status');
  var screen = document.getElementById('screen');
  var sound = document.getElementById('sound');
  var items = [address, start, exit, sound], selected = 1, request = null, poll = null, server = '', inLobby = false, inGame = false, storageKey = 'new-year-quiz-server';
  var lastView = '', videoIndex = -1, video = document.getElementById('game-video');
  var music = new Audio(), effect = new Audio(), mode = 0;
  music.loop = true;
  music.preload = 'none';
  music.src = '/media/music.mp3';
  try { mode = Number(localStorage.getItem('quiz-sound')) || 0; } catch (ignore) {}
  function soundLabel() {
    sound.textContent = ['Музыка и эффекты', 'Только эффекты', 'Без звука'][mode];
  }
  function playClip(audio) {
    try {
      var pending = audio.play();
      if (pending && pending.catch) { pending.catch(function () {}); }
    } catch (ignore) {}
  }
  function soundtrack(phase) {
    effect.pause();
    if (phase === 'video' || phase === 'home' || phase === 'finished' || mode !== 0) { music.pause(); }
    else {
      music.volume = phase === 'lobby' ? 0.6 : 0.32;
      if (music.paused) { playClip(music); }
    }
    var cue = { question: 'bell', answer: 'reveal', finished: 'win' }[phase];
    if (cue && mode !== 2) {
      effect.src = '/media/' + cue + '.mp3';
      effect.volume = 0.68;
      playClip(effect);
    }
  }
  soundLabel();
  sound.onclick = function () {
    mode = (mode + 1) % 3;
    try { localStorage.setItem('quiz-sound', String(mode)); } catch (ignore) {}
    soundLabel();
  };
  var qr = document.getElementById('qr'), qrError = document.getElementById('qr-error');
  var snow = document.getElementById('snow');
  for (var n = 0; n < 36; n++) {
    var flake = document.createElement('i');
    flake.style.left = (n * 37 % 100) + '%';
    flake.style.animationDuration = (9 + n % 11) + 's';
    flake.style.animationDelay = -(n * 7.3 % (9 + n % 11)) + 's';
    snow.appendChild(flake);
  }
  function select(index) { selected = (index + items.length) % items.length; items[selected].focus(); }
  function show(message, type) { status.textContent = message; status.className = 'status' + (type ? ' ' + type : ''); }
  function cancelRequest() { if (request) { var old = request; request = null; old.onreadystatechange = null; old.onerror = null; old.ontimeout = null; old.abort(); } }
  function get(url, callback) {
    var xhr = new XMLHttpRequest(); request = xhr;
    try { xhr.open('GET', url, true); xhr.timeout = 4000; xhr.onreadystatechange = function () { if (xhr.readyState !== 4 || xhr !== request) { return; } request = null; var data; try { data = JSON.parse(xhr.responseText); } catch (ignore) {} callback(xhr.status === 200, data); }; xhr.onerror = xhr.ontimeout = function () { if (xhr !== request) { return; } request = null; callback(false); }; xhr.send(); } catch (ignore) { request = null; callback(false); }
  }
  function mediaUrl(url) { return url.charAt(0) === '/' && url.charAt(1) !== '/' ? server + url : url; }
  function stopVideo() { video.pause(); video.removeAttribute('src'); video.load(); videoIndex = -1; }
  function finishVideo() { if (videoIndex < 0) { return; } var number = videoIndex, xhr = new XMLHttpRequest(); videoIndex = -1; video.pause(); xhr.open('POST', server + '/api/video-done', true); xhr.send(JSON.stringify({ questionIndex: number })); }
  video.onended = finishVideo;
  video.onerror = function () { document.getElementById('game-video-info').textContent = 'Не удалось воспроизвести видео. Нажмите Enter, чтобы продолжить.'; };
  function renderLobby(data) {
    var list = document.getElementById('players'), i, item, player, label, ready = 0;
    inGame = false; screen.className = 'screen lobby-view'; game.style.display = 'none'; lobby.style.display = 'block';
    document.getElementById('lobby-message').textContent = '';
    for (i = 0; i < data.players.length; i++) {
      player = data.players[i];
      if (player.ready) { ready++; }
      label = player.name + (player.ready ? ' ✓' : '');
      item = list.children[i];
      if (item && item.textContent === label) { continue; }
      item = document.createElement('div');
      item.className = 'player' + (player.ready ? ' ready' : '');
      item.textContent = label;
      if (list.children[i]) { list.replaceChild(item, list.children[i]); }
      else { list.appendChild(item); }
    }
    while (list.children.length > data.players.length) { list.removeChild(list.lastChild); }
    document.getElementById('count').textContent = 'Игроки ' + data.players.length + ' / ' + data.maxPlayers + (data.players.length ? '     Готовы ' + ready : '');
    if (lastView !== 'lobby') { stopVideo(); soundtrack('lobby'); back.focus(); lastView = 'lobby'; }
  }
  function renderGame(data) {
    var key = data.phase + ':' + data.questionIndex, q = data.question, image = document.getElementById('game-image'), body = document.getElementById('game-body'), wrap = document.getElementById('game-video-wrap');
    inGame = true; screen.className = 'screen game-view ' + data.phase + '-view'; lobby.style.display = 'none'; game.style.display = 'block';
    document.getElementById('game-progress').textContent = data.phase === 'finished' ? 'ВИКТОРИНА ЗАВЕРШЕНА' : 'ВОПРОС ' + (data.questionIndex + 1) + ' ИЗ ' + data.total;
    document.getElementById('game-timer').textContent = data.phase === 'question' || data.phase === 'answer' ? Math.ceil(data.remainingMs / 1000) + ' сек.' : '';
    if (data.phase === 'question' || data.phase === 'answer') { document.getElementById('game-info').textContent = data.phase === 'question' ? 'Ответили: ' + data.answerCount + ' из ' + data.players.length : 'Правильный ответ'; }
    if (key === lastView) { return; }
    soundtrack(data.phase);
    lastView = key; game.className = 'game ' + data.phase; body.scrollTop = 0; gameBack.focus();
    if (data.phase !== 'video') { stopVideo(); }
    if (data.phase === 'video' && q) {
      body.style.display = 'none'; wrap.style.display = 'block'; videoIndex = data.questionIndex; document.getElementById('game-video-info').textContent = 'Видео после ответа · Enter: пропустить';
      video.src = mediaUrl(q.video); video.load(); try { var result = video.play(); if (result && result.catch) { result.catch(function () { document.getElementById('game-video-info').textContent = 'Не удалось запустить видео. Enter: пропустить.'; }); } } catch (ignore) { document.getElementById('game-video-info').textContent = 'Не удалось запустить видео. Enter: пропустить.'; } return;
    }
    body.style.display = 'block'; wrap.style.display = 'none';
    var list = document.getElementById('game-options'); list.textContent = ''; list.className = 'game-options';
    if (data.phase === 'finished') {
      image.style.display = 'none';
      if (data.results.length <= 6) { list.className += ' short-list'; }
      var leaders = data.results.filter(function (row) { return row.rank === 1; });
      document.getElementById('game-question').textContent = leaders.length === 1 ? 'Победитель — ' + leaders[0].name + '!' : 'Ничья за первое место!';
      document.getElementById('game-info').textContent = 'Итоговый счёт';
      data.results.forEach(function (player) {
        var row = document.createElement('div'), points = document.createElement('b');
        row.className = 'game-option' + (player.rank === 1 ? ' winner' : '');
        row.textContent = player.rank + '. ' + player.name;
        points.textContent = player.score;
        row.appendChild(points);
        list.appendChild(row);
      });
      return;
    }
    if (!q) { return; }
    document.getElementById('game-question').textContent = q.text;
    if (q.image) { image.src = mediaUrl(q.image); image.style.display = 'block'; } else { image.removeAttribute('src'); image.style.display = 'none'; }
    q.options.forEach(function (option, i) { var row = document.createElement('div'); row.className = 'game-option' + (q.correct && q.correct.indexOf(i) !== -1 ? ' correct' : ''); row.textContent = (i + 1) + '. ' + option; list.appendChild(row); });
  }
  function update() { if (!inLobby || request) { return; } get(server + '/api/state', function (ok, data) { if (!inLobby) { return; } if (ok && data && data.players) { if (data.phase === 'lobby') { renderLobby(data); } else { renderGame(data); } } else if (inGame) { document.getElementById('game-info').textContent = 'Нет связи с сервером. Повторяем подключение…'; } else { document.getElementById('lobby-message').textContent = 'Нет связи с сервером. Повторяем подключение…'; } }); }
  function connect() {
    var url = address.value.replace(/^\s+|\s+$/g, '').replace(/\/+$/, '');
    if (!/^https?:\/\/[^\s\/?#]+$/i.test(url) || url.length > 101) { show('Укажите адрес вида http://192.168.1.110:3000', 'error'); select(0); return; }
    address.value = url; try { localStorage.setItem(storageKey, url); } catch (ignore) {} cancelRequest(); show('Подключение к серверу…');
    soundtrack('lobby');
    get(url + '/api/hello', function (ok, data) { if (!ok || !data || !data.ok || data.service !== 'new-year-quiz') { soundtrack('home'); show('Не удалось подключиться. Проверьте адрес и сервер.', 'error'); return; }
      server = url; inLobby = true; screen.className = 'screen lobby-view'; home.style.display = 'none'; lobby.style.display = 'block'; document.getElementById('play-url').textContent = url + '/play'; qr.style.display = 'block'; qrError.style.display = 'none'; qr.src = url + '/api/qr?url=' + encodeURIComponent(url + '/play'); back.focus(); update(); poll = setInterval(update, 1000);
    });
  }
  function goBack() { soundtrack('home'); if (inLobby) { inLobby = false; inGame = false; lastView = ''; screen.className = 'screen'; stopVideo(); clearInterval(poll); cancelRequest(); lobby.style.display = 'none'; game.style.display = 'none'; home.style.display = 'block'; show(''); select(1); return; } cancelRequest(); try { if (window.tizen && tizen.application) { tizen.application.getCurrentApplication().exit(); return; } } catch (ignore) {} if (window.history.length > 1) { window.history.back(); } else { show('Для выхода нажмите Back на пульте.'); } }
  address.value = 'http://192.168.1.110:3000'; try { address.value = localStorage.getItem(storageKey) || address.value; } catch (ignore) {}
  qr.onerror = function () { qr.style.display = 'none'; qrError.style.display = 'block'; };
  start.onclick = connect; exit.onclick = goBack; back.onclick = goBack; gameBack.onclick = goBack;
  items.forEach(function (item, index) { item.onfocus = function () { selected = index; }; });
  document.addEventListener('keydown', function (event) { var code = event.keyCode; if (code === 10009 || code === 27 || code === 461 || (code === 8 && document.activeElement !== address)) { event.preventDefault(); goBack(); } else if (inGame && code === 13 && videoIndex >= 0) { event.preventDefault(); finishVideo(); } else if (inGame && code === 13) { event.preventDefault(); goBack(); } else if (inGame && (code === 38 || code === 40)) { event.preventDefault(); document.getElementById('game-body').scrollTop += code === 38 ? -140 : 140; } else if (inLobby && code === 13) { event.preventDefault(); back.click(); } else if (!inLobby && (code === 38 || code === 40)) { event.preventDefault(); select(selected + (code === 38 ? -1 : 1)); } else if (!inLobby && (code === 37 || code === 39) && document.activeElement !== address) { event.preventDefault(); select(selected + (code === 37 ? -1 : 1)); } else if (!inLobby && code === 13 && document.activeElement !== address) { event.preventDefault(); items[selected].click(); } });
  select(1);
}());
