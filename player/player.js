(function () {
  'use strict';
  var name = document.getElementById('name'), message = document.getElementById('message'), button = document.getElementById('ready');
  var round = document.getElementById('round'), question = document.getElementById('question'), timerLabel = document.getElementById('timer'), answers = document.getElementById('answers'), submit = document.getElementById('submit');
  var identity = document.getElementById('identity'), nickname = document.getElementById('nickname'), nameError = document.getElementById('name-error');
  var score = document.getElementById('score'), initialized = false;
  nickname.oninput = function () { nameError.textContent = ''; };
  nickname.onkeydown = function (event) { if (event.keyCode === 13) { button.click(); } };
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
    if (state.phase === 'finished') {
      var winners = state.results.filter(function (row) { return row.rank === 1; });
      question.textContent = winners.length === 1 ? 'Победитель — ' + winners[0].name : 'Ничья за первое место!';
      submit.hidden = true;
      state.results.forEach(function (row) {
        var line = document.createElement('p');
        line.className = 'standing' + (row.rank === 1 ? ' winner' : '');
        line.textContent = row.rank + '. ' + row.name;
        var points = document.createElement('b');
        points.textContent = row.score;
        line.appendChild(points);
        answers.appendChild(line);
      });
      document.getElementById('round-message').textContent = '';
      return;
    }
    if (!q) { return; } question.textContent = q.text;
    if (state.phase === 'question') {
      q.options.forEach(function (value, i) { var label = document.createElement('label'), box = document.createElement('input'), text = document.createElement('span'); label.className = 'answer'; box.type = 'radio'; box.name = 'choice'; box.value = String(i); box.disabled = state.answered; box.checked = !!state.yourAnswer && state.yourAnswer.indexOf(i) !== -1; if (box.checked) { label.className += ' selected'; } box.onchange = function () { var previous = answers.querySelector('.selected'); if (previous) { previous.className = 'answer'; } label.className = 'answer selected'; document.getElementById('round-message').textContent = 'Нажмите «Ответить», чтобы подтвердить.'; }; text.textContent = value; label.appendChild(box); label.appendChild(text); answers.appendChild(label); });
      submit.hidden = state.answered; submit.disabled = false;
      document.getElementById('round-message').textContent = state.answered ? 'Ответ принят. Ждём окончания времени.' : 'Выберите один вариант.';
    } else {
      submit.hidden = true; document.getElementById('round-message').textContent = state.phase === 'video' ? 'Смотрите видео на телевизоре.' : (state.yourAnswer && state.yourAnswer[0] === q.correct[0] ? 'Верно! +1 балл. ' : 'Правильный ответ: ') + q.options[q.correct[0]];
    }
  }
  function render(ok, result) {
    busy = false;
    if (!ok) { if (result.state) { current = result.state; if (current.phase !== 'lobby') { renderRound(current); } } button.disabled = true; document.getElementById('round-message').textContent = result.error || 'Нет связи с сервером. Проверьте сеть.'; message.textContent = result.error || 'Нет связи с сервером. Проверяем подключение…'; return; }
    if (result.id) { id = result.id; try { sessionStorage.setItem('quiz-player-id', id); } catch (ignore) {} }
    ready = result.ready; name.textContent = result.state.phase === 'lobby' && !ready ? 'Кто играет?' : result.name; current = result.state;
    identity.hidden = current.phase !== 'lobby' || ready;
    if (!initialized || ready) { nickname.value = result.name; initialized = true; }
    if (current.phase !== 'lobby') {
      current.players.forEach(function (p) { if (p.name === result.name) { score.textContent = 'Баллы: ' + p.score; } });
      button.hidden = true; document.getElementById('lobby-hint').hidden = true; message.textContent = ''; round.hidden = false; renderRound(current); return; }
    viewKey = ''; round.hidden = true; button.hidden = false; document.getElementById('lobby-hint').hidden = false;
    message.textContent = ready ? 'Вы готовы. Ждём остальных игроков.' : 'Как вас представить на телевизоре?';
    button.disabled = false; button.textContent = ready ? 'Отменить готовность' : 'Готов';
  }
  function pulse() { if (busy) { return; } busy = true; post(id ? 'pulse' : 'join', { id: id }, function (ok, data) { if (!ok && id && data.error && data.error.indexOf('потеряно') !== -1) { id = ''; try { sessionStorage.removeItem('quiz-player-id'); } catch (ignore) {} } render(ok, data); }); }
  button.onclick = function () {
    if (busy) { return; }
    if (!ready && !nickname.value.trim()) { nameError.textContent = 'Введите имя.'; nickname.focus(); return; }
    busy = true; button.disabled = true;
    post('ready', { id: id, ready: !ready, name: nickname.value }, function (ok, data) {
      if (!ok && data.error) {
        busy = false; button.disabled = false; nameError.textContent = data.error; nickname.focus(); return;
      }
      nameError.textContent = ''; render(ok, data);
    });
  };
  submit.onclick = function () { var boxes = answers.querySelectorAll('input:checked'), chosen = [], i; for (i = 0; i < boxes.length; i++) { chosen.push(Number(boxes[i].value)); } if (!chosen.length) { document.getElementById('round-message').textContent = 'Выберите один вариант.'; return; } if (busy || !current) { return; } busy = true; submit.disabled = true; post('answer', { id: id, questionIndex: current.questionIndex, answers: chosen }, render); };
  pulse(); setInterval(pulse, 1000);
}());
