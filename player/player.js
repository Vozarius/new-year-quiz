(function () {
  'use strict';
  var name = document.getElementById('name'), message = document.getElementById('message'), button = document.getElementById('ready');
  var round = document.getElementById('round'), question = document.getElementById('question'), timerLabel = document.getElementById('timer'), answers = document.getElementById('answers'), submit = document.getElementById('submit');
  var id = '', ready = false, busy = false, current = null, viewKey = '';
  try { id = sessionStorage.getItem('quiz-player-id') || ''; } catch (ignore) {}
  function post(endpoint, data, callback) {
    var xhr = new XMLHttpRequest(), completed = false;
    function done() { if (completed) { return; } completed = true; var result; try { result = JSON.parse(xhr.responseText); } catch (ignore) { result = {}; } callback(xhr.status === 200, result); }
    try { xhr.open('POST', '/api/' + endpoint, true); xhr.timeout = 4000; xhr.onreadystatechange = function () { if (xhr.readyState === 4) { done(); } }; xhr.onerror = xhr.ontimeout = done; xhr.send(JSON.stringify(data)); } catch (ignore) { callback(false, {}); }
  }
  function renderRound(state) {
    var q = state.question, key = state.phase + ':' + state.questionIndex + ':' + state.answered;
    document.getElementById('progress').textContent = state.phase === 'finished' ? 'Игра завершена' : 'Вопрос ' + (state.questionIndex + 1) + ' из ' + state.total;
    timerLabel.textContent = state.phase === 'question' || state.phase === 'answer' ? 'Осталось: ' + Math.ceil(state.remainingMs / 1000) + ' сек.' : '';
    if (viewKey === key) { if (state.phase === 'question' && !state.answered) { submit.disabled = false; } return; } viewKey = key; answers.textContent = '';
    if (state.phase === 'finished') { question.textContent = 'Игра завершена!'; submit.hidden = true; document.getElementById('round-message').textContent = 'Результаты показаны на телевизоре.'; return; }
    if (!q) { return; } question.textContent = q.text;
    if (state.phase === 'question') {
      q.options.forEach(function (value, i) { var label = document.createElement('label'), box = document.createElement('input'), text = document.createElement('span'); label.className = 'answer'; box.type = 'checkbox'; box.value = String(i); box.disabled = state.answered; text.textContent = value; label.appendChild(box); label.appendChild(text); answers.appendChild(label); });
      submit.hidden = state.answered; submit.disabled = false;
      document.getElementById('round-message').textContent = state.answered ? 'Ответ принят. Ждём окончания времени.' : 'Выберите один или несколько вариантов.';
    } else {
      submit.hidden = true; document.getElementById('round-message').textContent = state.phase === 'video' ? 'Смотрите видео на телевизоре.' : 'Правильный ответ: ' + q.correct.map(function (i) { return q.options[i]; }).join(', ');
    }
  }
  function render(ok, result) {
    busy = false;
    if (!ok) { if (result.state) { current = result.state; if (current.phase !== 'lobby') { renderRound(current); } } button.disabled = true; document.getElementById('round-message').textContent = result.error || 'Нет связи с сервером. Проверьте сеть.'; message.textContent = result.error || 'Нет связи с сервером. Проверяем подключение…'; return; }
    if (result.id) { id = result.id; try { sessionStorage.setItem('quiz-player-id', id); } catch (ignore) {} }
    ready = result.ready; name.textContent = result.name; current = result.state;
    if (current.phase !== 'lobby') { button.hidden = true; document.getElementById('lobby-hint').hidden = true; message.textContent = ''; round.hidden = false; renderRound(current); return; }
    viewKey = ''; round.hidden = true; button.hidden = false; document.getElementById('lobby-hint').hidden = false;
    message.textContent = ready ? 'Вы готовы. Ждём остальных игроков.' : 'Вы в игре! Нажмите кнопку, когда будете готовы.';
    button.disabled = false; button.textContent = ready ? 'Отменить готовность' : 'Готов';
  }
  function pulse() { if (busy) { return; } busy = true; post(id ? 'pulse' : 'join', { id: id }, function (ok, data) { if (!ok && id && data.error && data.error.indexOf('потеряно') !== -1) { id = ''; try { sessionStorage.removeItem('quiz-player-id'); } catch (ignore) {} } render(ok, data); }); }
  button.onclick = function () { if (busy) { return; } busy = true; button.disabled = true; post('ready', { id: id, ready: !ready }, render); };
  submit.onclick = function () { var boxes = answers.querySelectorAll('input:checked'), chosen = [], i; for (i = 0; i < boxes.length; i++) { chosen.push(Number(boxes[i].value)); } if (!chosen.length) { document.getElementById('round-message').textContent = 'Выберите хотя бы один вариант.'; return; } if (busy || !current) { return; } busy = true; submit.disabled = true; post('answer', { id: id, questionIndex: current.questionIndex, answers: chosen }, render); };
  pulse(); setInterval(pulse, 1000);
}());
