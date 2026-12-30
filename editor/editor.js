(function () {
  'use strict';
  var quiz = { version: 1, title: '', questions: [] }, selected = -1, dirty = false;
  var title = document.getElementById('title'), list = document.getElementById('question-list');
  var question = document.getElementById('question'), empty = document.getElementById('empty');
  var text = document.getElementById('question-text'), options = document.getElementById('options');
  var imageField = document.getElementById('question-image'), videoField = document.getElementById('question-video');
  var preview = document.getElementById('preview-area'), video = document.getElementById('preview-video'), videoTimer = null;
  var file = document.getElementById('file'), notice = document.getElementById('notice');
  function tell(message, success) { notice.hidden = !message; notice.textContent = message || ''; notice.className = 'notice' + (success ? ' success' : ''); }
  function changed() { dirty = true; tell(''); summary(); }
  function summary() { document.getElementById('count').textContent = quiz.questions.length; document.getElementById('summary').textContent = 'Вопросов: ' + quiz.questions.length + (dirty ? ' · Есть несохранённые изменения' : ''); }
  function listQuestions() {
    list.textContent = '';
    quiz.questions.forEach(function (q, index) {
      var item = document.createElement('button'); item.type = 'button'; item.className = 'question-item' + (index === selected ? ' active' : '');
      item.textContent = (index + 1) + '. ' + (q.text.replace(/^\s+|\s+$/g, '') || 'Новый вопрос');
      item.title = q.text || 'Новый вопрос'; item.onclick = function () { selected = index; render(); }; list.appendChild(item);
    });
    summary();
  }
  function renderOptions() {
    var q = quiz.questions[selected]; options.textContent = '';
    q.options.forEach(function (value, index) {
      var row = document.createElement('div'), check = document.createElement('input'), field = document.createElement('input'), remove = document.createElement('button');
      row.className = 'option'; check.type = 'checkbox'; check.checked = q.correct.indexOf(index) !== -1; check.setAttribute('aria-label', 'Вариант ' + (index + 1) + ' правильный');
      check.onchange = function () { var at = q.correct.indexOf(index); if (check.checked && at === -1) { q.correct.push(index); q.correct.sort(function (a, b) { return a - b; }); } else if (!check.checked && at !== -1) { q.correct.splice(at, 1); } changed(); };
      field.type = 'text'; field.value = value; field.placeholder = 'Вариант ' + (index + 1); field.setAttribute('aria-label', 'Вариант ответа ' + (index + 1));
      field.oninput = function () { q.options[index] = field.value; changed(); };
      remove.type = 'button'; remove.className = 'remove-option'; remove.textContent = '×'; remove.title = 'Удалить вариант'; remove.setAttribute('aria-label', 'Удалить вариант ' + (index + 1));
      remove.onclick = function () { if (!window.confirm('Удалить вариант ответа?')) { return; } q.options.splice(index, 1); q.correct = q.correct.filter(function (n) { return n !== index; }).map(function (n) { return n > index ? n - 1 : n; }); changed(); renderOptions(); };
      row.appendChild(check); row.appendChild(field); row.appendChild(remove); options.appendChild(row);
    });
  }
  function render() {
    var q; title.value = quiz.title; listQuestions(); question.hidden = selected < 0; empty.hidden = selected >= 0;
    if (selected < 0) { return; }
    q = quiz.questions[selected]; document.getElementById('question-number').textContent = 'ВОПРОС ' + (selected + 1) + ' ИЗ ' + quiz.questions.length;
    preview.hidden = true; clearTimeout(videoTimer); video.pause(); video.removeAttribute('src'); video.load(); imageField.value = q.image || ''; videoField.value = q.video || '';
    text.value = q.text; document.getElementById('move-up').disabled = selected === 0; document.getElementById('move-down').disabled = selected === quiz.questions.length - 1; renderOptions();
  }
  function add() { quiz.questions.push({ text: '', options: ['', '', '', ''], correct: [] }); selected = quiz.questions.length - 1; changed(); render(); text.focus(); }
  function canDiscard() { return !dirty || window.confirm('Есть несохранённые изменения. Продолжить без сохранения?'); }
  title.oninput = function () { quiz.title = title.value; changed(); };
  text.oninput = function () { quiz.questions[selected].text = text.value; changed(); listQuestions(); };
  function mediaInput(field, name) { field.oninput = function () { var value = field.value.replace(/^\s+|\s+$/g, ''); if (value) { quiz.questions[selected][name] = value; } else { delete quiz.questions[selected][name]; } changed(); preview.hidden = true; clearTimeout(videoTimer); video.pause(); }; }
  mediaInput(imageField, 'image'); mediaInput(videoField, 'video');
  document.getElementById('preview').onclick = function () {
    var q = quiz.questions[selected], image = document.getElementById('preview-image'), output = document.getElementById('preview-options');
    var errors = QuizFormat.validate({ version: 1, title: 'Предпросмотр', questions: [q] });
    if (errors.length) { tell('Исправьте перед предпросмотром:\n' + errors.join('\n')); return; }
    tell(''); clearTimeout(videoTimer); preview.hidden = false; image.hidden = !q.image; if (q.image) { image.src = q.image; } else { image.removeAttribute('src'); }
    document.getElementById('preview-text').textContent = q.text; output.textContent = '';
    q.options.forEach(function (answer, index) { var p = document.createElement('p'); p.textContent = (index + 1) + '. ' + answer; output.appendChild(p); });
    document.getElementById('reveal').hidden = false; document.getElementById('preview-answer').hidden = true; document.getElementById('preview-error').hidden = true;
    video.pause(); video.hidden = true; video.removeAttribute('src'); video.load();
  };
  document.getElementById('reveal').onclick = function () {
    var q = quiz.questions[selected], answer = document.getElementById('preview-answer');
    answer.textContent = 'Правильный ответ: ' + q.correct.map(function (index) { return q.options[index]; }).join(', '); answer.hidden = false; this.hidden = true;
    if (q.video) { videoTimer = setTimeout(function () { video.hidden = false; video.src = q.video; video.load(); var result = video.play(); if (result && result.catch) { result.catch(function () { document.getElementById('preview-error').textContent = 'Нажмите кнопку воспроизведения видео.'; document.getElementById('preview-error').hidden = false; }); } }, 3000); }
  };
  video.onerror = function () { document.getElementById('preview-error').textContent = 'Не удалось воспроизвести видео. Проверьте адрес и формат.'; document.getElementById('preview-error').hidden = false; };
  document.getElementById('add').onclick = document.getElementById('add-first').onclick = add;
  document.getElementById('add-option').onclick = function () { quiz.questions[selected].options.push(''); changed(); renderOptions(); options.lastChild.querySelector('input[type=text]').focus(); };
  document.getElementById('remove-question').onclick = function () { if (!window.confirm('Удалить этот вопрос?')) { return; } quiz.questions.splice(selected, 1); selected = quiz.questions.length ? Math.min(selected, quiz.questions.length - 1) : -1; changed(); render(); };
  function move(delta) { var to = selected + delta, item = quiz.questions[selected]; if (to < 0 || to >= quiz.questions.length) { return; } quiz.questions.splice(selected, 1); quiz.questions.splice(to, 0, item); selected = to; changed(); render(); }
  document.getElementById('move-up').onclick = function () { move(-1); };
  document.getElementById('move-down').onclick = function () { move(1); };
  document.getElementById('new').onclick = function () { if (!canDiscard()) { return; } quiz = { version: 1, title: '', questions: [] }; selected = -1; dirty = false; tell(''); render(); };
  document.getElementById('open').onclick = function () { file.click(); };
  file.onchange = function () {
    var chosen = file.files[0], reader; file.value = ''; if (!chosen) { return; }
    if (chosen.size > 2 * 1024 * 1024) { tell('Файл слишком большой: максимум 2 МБ.'); return; }
    reader = new FileReader(); reader.onload = function () {
      var parsed, errors; try { parsed = JSON.parse(String(reader.result).replace(/^\uFEFF/, '')); } catch (e) { tell('Не удалось прочитать JSON: ' + e.message); return; }
      errors = QuizFormat.validate(parsed); if (errors.length) { tell('Файл не соответствует формату:\n' + errors.slice(0, 20).join('\n') + (errors.length > 20 ? '\nПоказаны первые 20 ошибок.' : '')); return; }
      if (!canDiscard()) { return; } quiz = parsed; selected = quiz.questions.length ? 0 : -1; dirty = false; render(); tell('Файл открыт: ' + chosen.name, true);
    }; reader.onerror = function () { tell('Не удалось прочитать файл.'); }; reader.readAsText(chosen, 'UTF-8');
  };
  document.getElementById('save').onclick = function () {
    var errors = QuizFormat.validate(quiz), blob, url, link;
    if (errors.length) { tell('Исправьте перед сохранением:\n' + errors.slice(0, 20).join('\n') + (errors.length > 20 ? '\nПоказаны первые 20 ошибок.' : '')); return; }
    try { blob = new Blob([JSON.stringify(quiz, null, 2) + '\n'], { type: 'application/json;charset=utf-8' }); url = URL.createObjectURL(blob); link = document.createElement('a'); link.href = url; link.download = 'quiz.json'; document.body.appendChild(link); link.click(); document.body.removeChild(link); setTimeout(function () { URL.revokeObjectURL(url); }, 1000); dirty = false; summary(); tell('Файл quiz.json подготовлен к скачиванию. Проверьте папку загрузок браузера.', true); } catch (e) { tell('Не удалось сохранить файл: ' + e.message); }
  };
  window.addEventListener('beforeunload', function (event) { if (dirty) { event.preventDefault(); event.returnValue = ''; return ''; } });
  render();
}());
