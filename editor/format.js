(function (root) {
  'use strict';
  function validate(quiz) {
    var errors = [], i, j, q, seen, n;
    function extra(obj, allowed, label) {
      var key;
      for (key in obj) { if (Object.prototype.hasOwnProperty.call(obj, key) && allowed.indexOf(key) === -1) { errors.push(label + ': неизвестное поле «' + key + '».'); } }
    }
    function text(value) { return typeof value === 'string' && value.replace(/^\s+|\s+$/g, '').length > 0; }
    if (!quiz || typeof quiz !== 'object' || Array.isArray(quiz)) { return ['Викторина должна быть объектом JSON.']; }
    extra(quiz, ['version', 'title', 'questions'], 'Викторина');
    if (quiz.version !== 1) { errors.push('Поле version должно быть равно 1.'); }
    if (!text(quiz.title)) { errors.push('Укажите название викторины.'); }
    if (!Array.isArray(quiz.questions)) { errors.push('Поле questions должно быть массивом.'); return errors; }
    if (!quiz.questions.length) { errors.push('Добавьте хотя бы один вопрос.'); }
    for (i = 0; i < quiz.questions.length; i++) {
      q = quiz.questions[i]; n = 'Вопрос ' + (i + 1);
      if (!q || typeof q !== 'object' || Array.isArray(q)) { errors.push(n + ': ожидается объект.'); continue; }
      extra(q, ['text', 'options', 'correct', 'image', 'video'], n);
      if (!text(q.text)) { errors.push(n + ': укажите текст вопроса.'); }
      ['image', 'video'].forEach(function (field) {
        if (q[field] !== undefined && (typeof q[field] !== 'string' || (q[field] && !/^(https?:\/\/[^\s]+|\/[^\s]*)$/i.test(q[field])))) {
          errors.push(n + ': ' + field + ' должен быть ссылкой http(s) или путём, начинающимся с /.');
        }
      });
      if (!Array.isArray(q.options)) { errors.push(n + ': поле options должно быть массивом.'); continue; }
      if (q.options.length < 2) { errors.push(n + ': нужно как минимум два варианта.'); }
      for (j = 0; j < q.options.length; j++) { if (!text(q.options[j])) { errors.push(n + ', вариант ' + (j + 1) + ': введите текст.'); } }
      if (!Array.isArray(q.correct) || !q.correct.length) { errors.push(n + ': выберите хотя бы один правильный ответ.'); continue; }
      seen = {};
      for (j = 0; j < q.correct.length; j++) {
        if (typeof q.correct[j] !== 'number' || q.correct[j] % 1 !== 0 || q.correct[j] < 0 || q.correct[j] >= q.options.length) { errors.push(n + ': правильный ответ должен быть индексом существующего варианта.'); }
        else if (seen[q.correct[j]]) { errors.push(n + ': индекс правильного ответа повторяется.'); }
        else { seen[q.correct[j]] = true; }
      }
    }
    return errors;
  }
  var api = { validate: validate };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; }
  else { root.QuizFormat = api; }
}(this));
