(function () {
  'use strict';
  var name = document.getElementById('name'), message = document.getElementById('message'), button = document.getElementById('ready');
  var id = '', ready = false, busy = false, timer;
  try { id = sessionStorage.getItem('quiz-player-id') || ''; } catch (ignore) {}
  function post(endpoint, data, callback) {
    var xhr = new XMLHttpRequest(); xhr.open('POST', '/api/' + endpoint, true); xhr.timeout = 8000;
    xhr.onreadystatechange = function () { if (xhr.readyState !== 4) { return; } var result; try { result = JSON.parse(xhr.responseText); } catch (ignore) { result = {}; } callback(xhr.status === 200, result); };
    xhr.send(JSON.stringify(data));
  }
  function render(ok, result) {
    busy = false;
    if (!ok) { button.disabled = true; message.textContent = result.error || 'Нет связи с сервером. Проверьте сеть.'; return; }
    if (result.id) { id = result.id; try { sessionStorage.setItem('quiz-player-id', id); } catch (ignore) {} }
    ready = result.ready; name.textContent = result.name;
    if (result.state.phase === 'started') { message.textContent = 'Все готовы! Игра началась. Вопросы появятся в следующей версии.'; button.disabled = true; button.textContent = 'Игра началась'; return; }
    message.textContent = ready ? 'Вы готовы. Ждём остальных игроков.' : 'Вы в игре! Нажмите кнопку, когда будете готовы.';
    button.disabled = false; button.textContent = ready ? 'Отменить готовность' : 'Готов';
  }
  function pulse() { if (busy) { return; } busy = true; post(id ? 'pulse' : 'join', { id: id }, function (ok, data) { if (!ok && id && data.error && data.error.indexOf('потеряно') !== -1) { id = ''; try { sessionStorage.removeItem('quiz-player-id'); } catch (ignore) {} } render(ok, data); }); }
  button.onclick = function () { if (busy) { return; } busy = true; button.disabled = true; post('ready', { id: id, ready: !ready }, render); };
  pulse(); timer = setInterval(pulse, 4000);
}());
