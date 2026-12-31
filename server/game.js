'use strict';
module.exports = function createGame(quiz, settings, clock) {
  var phase = 'lobby', index = -1, deadline = 0, answers = {}, players = [];
  var now = clock || Date.now;
  function beginQuestion(at) { index++; answers = {}; if (index >= quiz.questions.length) { phase = 'finished'; deadline = 0; return; } phase = 'question'; deadline = at + settings.questionMs; }
  function reveal(at) {
    var correct = quiz.questions[index].correct.slice().sort(function (a, b) { return a - b; }).join(',');
    players.forEach(function (player) { if (answers[player.id] && answers[player.id].slice().sort(function (a, b) { return a - b; }).join(',') === correct) { player.score = (player.score || 0) + 1; } });
    phase = 'answer'; deadline = at + settings.answerMs;
  }
  function tick() {
    var time = now(), guard = 0;
    while (deadline && time >= deadline && guard++ < quiz.questions.length * 3 + 3) {
      var at = deadline;
      if (phase === 'question') { reveal(at); }
      else if (phase === 'answer') { if (quiz.questions[index].video) { phase = 'video'; deadline = time + settings.videoMaxMs; } else { beginQuestion(at); } }
      else if (phase === 'video') { beginQuestion(at); }
      else { break; }
    }
  }
  function start(list) { if (phase !== 'lobby') { return; } players = list; players.forEach(function (p) { p.score = 0; }); index = -1; beginQuestion(now()); }
  function reset() { phase = 'lobby'; index = -1; deadline = 0; answers = {}; players = []; }
  function submit(id, number, choice) {
    tick(); var q = quiz.questions[index];
    if (phase !== 'question' || number !== index) { return 'Время ответа истекло.'; }
    if (answers[id]) { return 'Ответ уже отправлен.'; }
    if (!Array.isArray(choice) || !choice.length || choice.length > q.options.length || choice.some(function (n, i) { return typeof n !== 'number' || n % 1 !== 0 || n < 0 || n >= q.options.length || choice.indexOf(n) !== i; })) { return 'Выберите хотя бы один вариант ответа.'; }
    answers[id] = choice.slice(); return null;
  }
  function state(id) {
    tick(); var q = quiz.questions[index], result = { phase: phase, title: quiz.title, questionIndex: index, total: quiz.questions.length, remainingMs: deadline ? Math.max(0, deadline - now()) : 0 };
    if (q && (phase === 'question' || phase === 'answer' || phase === 'video')) {
      result.question = { text: q.text, options: q.options, image: q.image || '' };
      if (phase !== 'question') { result.question.correct = q.correct; }
      if (phase === 'video') { result.question.video = q.video; }
      result.answered = !!answers[id];
      result.answerCount = Object.keys(answers).length;
    }
    return result;
  }
  return { start: start, reset: reset, state: state, submit: submit, videoDone: function (number) { tick(); if (phase === 'video' && number === index) { beginQuestion(now()); return true; } return false; } };
};
