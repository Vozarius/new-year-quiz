(function () {
  'use strict';
  var address = document.getElementById('address'), start = document.getElementById('start'), exit = document.getElementById('exit'), back = document.getElementById('back'), gameBack = document.getElementById('game-back');
  var home = document.getElementById('home'), lobby = document.getElementById('lobby'), game = document.getElementById('game'), status = document.getElementById('status');
  var items = [address, start, exit], selected = 1, request = null, poll = null, server = '', inLobby = false, inGame = false, storageKey = 'new-year-quiz-server';
  var lastView = '', videoIndex = -1, video = document.getElementById('game-video');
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
    var list = document.getElementById('players'), i, item, state;
    inGame = false; game.style.display = 'none'; lobby.style.display = 'block';
    document.getElementById('count').textContent = 'Игроки: ' + data.players.length + ' / ' + data.maxPlayers;
    document.getElementById('lobby-title').textContent = 'Собираем игроков'; document.getElementById('lobby-message').textContent = 'Подключитесь и нажмите «Готов».';
    list.textContent = '';
    for (i = 0; i < data.players.length; i++) { item = document.createElement('div'); item.className = 'player' + (data.players[i].ready ? ' ready' : ''); item.appendChild(document.createTextNode(data.players[i].name)); state = document.createElement('span'); state.textContent = data.players[i].ready ? 'Готов' : 'Ожидаем готовности'; item.appendChild(state); list.appendChild(item); }
    if (lastView !== 'lobby') { stopVideo(); back.focus(); lastView = 'lobby'; }
  }
  function renderGame(data) {
    var key = data.phase + ':' + data.questionIndex, q = data.question, image = document.getElementById('game-image'), body = document.getElementById('game-body'), wrap = document.getElementById('game-video-wrap');
    inGame = true; lobby.style.display = 'none'; game.style.display = 'block';
    document.getElementById('game-progress').textContent = data.phase === 'finished' ? 'ВИКТОРИНА ЗАВЕРШЕНА' : 'ВОПРОС ' + (data.questionIndex + 1) + ' ИЗ ' + data.total;
    document.getElementById('game-timer').textContent = data.phase === 'question' || data.phase === 'answer' ? Math.ceil(data.remainingMs / 1000) + ' сек.' : '';
    if (data.phase === 'question' || data.phase === 'answer') { document.getElementById('game-info').textContent = data.phase === 'question' ? 'Ответили: ' + data.answerCount + ' из ' + data.players.length : 'Правильный ответ'; }
    if (key === lastView) { return; }
    lastView = key; gameBack.focus();
    if (data.phase !== 'video') { stopVideo(); }
    if (data.phase === 'video' && q) {
      body.style.display = 'none'; wrap.style.display = 'block'; videoIndex = data.questionIndex; document.getElementById('game-video-info').textContent = 'Видео после ответа · Enter — пропустить';
      video.src = mediaUrl(q.video); video.load(); try { var result = video.play(); if (result && result.catch) { result.catch(function () { document.getElementById('game-video-info').textContent = 'Не удалось запустить видео. Enter — пропустить.'; }); } } catch (ignore) { document.getElementById('game-video-info').textContent = 'Не удалось запустить видео. Enter — пропустить.'; } return;
    }
    body.style.display = 'block'; wrap.style.display = 'none';
    var list = document.getElementById('game-options'); list.textContent = '';
    if (data.phase === 'finished') {
      image.style.display = 'none'; document.getElementById('game-question').textContent = 'Игра завершена!'; document.getElementById('game-info').textContent = 'Результаты игроков:';
      data.players.forEach(function (player) { var row = document.createElement('div'); row.className = 'game-option'; row.textContent = player.name + ': ' + player.score; list.appendChild(row); }); return;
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
    get(url + '/api/hello', function (ok, data) { if (!ok || !data || !data.ok || data.service !== 'new-year-quiz') { show('Не удалось подключиться. Проверьте адрес и сервер.', 'error'); return; }
      server = url; inLobby = true; home.style.display = 'none'; lobby.style.display = 'block'; document.getElementById('play-url').textContent = url + '/play'; document.getElementById('qr').src = url + '/api/qr?url=' + encodeURIComponent(url + '/play'); back.focus(); update(); poll = setInterval(update, 1000);
    });
  }
  function goBack() { if (inLobby) { inLobby = false; inGame = false; lastView = ''; stopVideo(); clearInterval(poll); cancelRequest(); lobby.style.display = 'none'; game.style.display = 'none'; home.style.display = 'block'; show('Ожидание подключения'); select(1); return; } cancelRequest(); try { if (window.tizen && tizen.application) { tizen.application.getCurrentApplication().exit(); return; } } catch (ignore) {} if (window.history.length > 1) { window.history.back(); } else { show('Для выхода нажмите Back на пульте.'); } }
  address.value = 'http://192.168.1.110:3000'; try { address.value = localStorage.getItem(storageKey) || address.value; } catch (ignore) {}
  document.getElementById('qr').onerror = function () { document.getElementById('lobby-message').textContent = 'Не удалось загрузить QR-код. Откройте указанный адрес на телефоне.'; };
  start.onclick = connect; exit.onclick = goBack; back.onclick = goBack; gameBack.onclick = goBack;
  items.forEach(function (item, index) { item.onfocus = function () { selected = index; }; });
  document.addEventListener('keydown', function (event) { var code = event.keyCode; if (code === 10009 || code === 27 || code === 461 || (code === 8 && document.activeElement !== address)) { event.preventDefault(); goBack(); } else if (inGame && code === 13 && videoIndex >= 0) { event.preventDefault(); finishVideo(); } else if (inGame && code === 13) { event.preventDefault(); goBack(); } else if (inLobby && code === 13) { event.preventDefault(); back.click(); } else if (!inLobby && (code === 38 || code === 40)) { event.preventDefault(); select(selected + (code === 38 ? -1 : 1)); } else if (!inLobby && (code === 37 || code === 39) && document.activeElement !== address) { event.preventDefault(); select(selected + (code === 37 ? -1 : 1)); } else if (!inLobby && code === 13 && document.activeElement !== address) { event.preventDefault(); items[selected].click(); } });
  select(1);
}());
