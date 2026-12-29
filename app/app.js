(function () {
  'use strict';
  var address = document.getElementById('address'), start = document.getElementById('start'), exit = document.getElementById('exit'), back = document.getElementById('back');
  var home = document.getElementById('home'), lobby = document.getElementById('lobby'), status = document.getElementById('status');
  var items = [address, start, exit], selected = 1, request = null, poll = null, server = '', inLobby = false, storageKey = 'new-year-quiz-server';
  function select(index) { selected = (index + items.length) % items.length; items[selected].focus(); }
  function show(message, type) { status.textContent = message; status.className = 'status' + (type ? ' ' + type : ''); }
  function cancelRequest() { if (request) { var old = request; request = null; old.onreadystatechange = null; old.onerror = null; old.ontimeout = null; old.abort(); } }
  function get(url, callback) {
    var xhr = new XMLHttpRequest(); request = xhr;
    try { xhr.open('GET', url, true); xhr.timeout = 8000; xhr.onreadystatechange = function () { if (xhr.readyState !== 4 || xhr !== request) { return; } request = null; var data; try { data = JSON.parse(xhr.responseText); } catch (ignore) {} callback(xhr.status === 200, data); }; xhr.onerror = xhr.ontimeout = function () { if (xhr !== request) { return; } request = null; callback(false); }; xhr.send(); } catch (ignore) { request = null; callback(false); }
  }
  function render(data) {
    var list = document.getElementById('players'), i, item, state;
    document.getElementById('count').textContent = 'Игроки: ' + data.players.length + ' / ' + data.maxPlayers;
    document.getElementById('lobby-title').textContent = data.phase === 'started' ? 'Все готовы!' : 'Собираем игроков';
    document.getElementById('lobby-message').textContent = data.phase === 'started' ? 'Игра началась. Вопросы появятся в следующей версии.' : 'Подключитесь и нажмите «Готов».';
    list.textContent = '';
    for (i = 0; i < data.players.length; i++) { item = document.createElement('div'); item.className = 'player' + (data.players[i].ready ? ' ready' : ''); item.appendChild(document.createTextNode(data.players[i].name)); state = document.createElement('span'); state.textContent = data.players[i].ready ? 'Готов' : 'Ожидаем готовности'; item.appendChild(state); list.appendChild(item); }
  }
  function update() { if (!inLobby || request) { return; } get(server + '/api/state', function (ok, data) { if (!inLobby) { return; } if (ok && data && data.players) { render(data); } else { document.getElementById('lobby-message').textContent = 'Нет связи с сервером. Повторяем подключение…'; } }); }
  function connect() {
    var url = address.value.replace(/^\s+|\s+$/g, '').replace(/\/+$/, '');
    if (!/^https?:\/\/[^\s\/?#]+$/i.test(url) || url.length > 101) { show('Укажите адрес вида http://192.168.1.110:3000', 'error'); select(0); return; }
    address.value = url; try { localStorage.setItem(storageKey, url); } catch (ignore) {} cancelRequest(); show('Подключение к серверу…');
    get(url + '/api/hello', function (ok, data) { if (!ok || !data || !data.ok || data.service !== 'new-year-quiz') { show('Не удалось подключиться. Проверьте адрес и сервер.', 'error'); return; }
      server = url; inLobby = true; home.style.display = 'none'; lobby.style.display = 'block'; document.getElementById('play-url').textContent = url + '/play'; document.getElementById('qr').src = url + '/api/qr?url=' + encodeURIComponent(url + '/play'); back.focus(); update(); poll = setInterval(update, 3000);
    });
  }
  function goBack() { if (inLobby) { inLobby = false; clearInterval(poll); cancelRequest(); lobby.style.display = 'none'; home.style.display = 'block'; show('Ожидание подключения'); select(1); return; } cancelRequest(); try { if (window.tizen && tizen.application) { tizen.application.getCurrentApplication().exit(); return; } } catch (ignore) {} if (window.history.length > 1) { window.history.back(); } else { show('Для выхода нажмите Back на пульте.'); } }
  address.value = 'http://192.168.1.110:3000'; try { address.value = localStorage.getItem(storageKey) || address.value; } catch (ignore) {}
  document.getElementById('qr').onerror = function () { document.getElementById('lobby-message').textContent = 'Не удалось загрузить QR-код. Откройте указанный адрес на телефоне.'; };
  start.onclick = connect; exit.onclick = goBack; back.onclick = goBack;
  items.forEach(function (item, index) { item.onfocus = function () { selected = index; }; });
  document.addEventListener('keydown', function (event) { var code = event.keyCode; if (code === 10009 || code === 27 || code === 461 || (code === 8 && document.activeElement !== address)) { event.preventDefault(); goBack(); } else if (inLobby && code === 13) { event.preventDefault(); back.click(); } else if (!inLobby && (code === 38 || code === 40)) { event.preventDefault(); select(selected + (code === 38 ? -1 : 1)); } else if (!inLobby && (code === 37 || code === 39) && document.activeElement !== address) { event.preventDefault(); select(selected + (code === 37 ? -1 : 1)); } else if (!inLobby && code === 13 && document.activeElement !== address) { event.preventDefault(); items[selected].click(); } });
  select(1);
}());
