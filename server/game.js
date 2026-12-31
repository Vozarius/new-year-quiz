'use strict';
module.exports = function createGame(quiz, settings, clock) {
  var phase = 'lobby', index = -1, deadline = 0, answers = {}, players = [], results;
  function standings() {
    var rows = players.map(function (p) { return { name: p.name, score: p.score }; });
    rows.sort(function (a, b) { return b.score - a.score; });
    rows.forEach(function (row, i) {
      row.rank = i && row.score === rows[i - 1].score ? rows[i - 1].rank : i + 1;
    });
    return rows;
  }
  var now = clock || Date.now;
  function beginQuestion(at) { index++; answers = {}; if (index >= quiz.questions.length) { results = standings(); phase = 'finished'; deadline = 0; return; } phase = 'question'; deadline = at + settings.questionMs; }
  function reveal(at) {
    var correct = quiz.questions[index].correct[0];
    players.forEach(function (player) {
      if (answers[player.id] && answers[player.id][0] === correct) { player.score++; }
    });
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
  function shortenIfEveryoneAnswered() {
    if (phase === 'question' && players.length && players.every(function (player) { return !!answers[player.id]; })) {
      deadline = Math.min(deadline, now() + 1000);
    }
  }
  function syncPlayers(list) {
    tick();
    players = list;
    shortenIfEveryoneAnswered();
  }
  function submit(id, number, choice) {
    tick(); var q = quiz.questions[index];
    if (phase !== 'question' || number !== index) { return 'Время ответа истекло.'; }
    if (answers[id]) { return 'Ответ уже отправлен.'; }
    if (!Array.isArray(choice) || choice.length !== 1 || typeof choice[0] !== 'number' || choice[0] % 1 !== 0 || choice[0] < 0 || choice[0] >= q.options.length) { return 'Выберите один вариант ответа.'; }
    answers[id] = choice.slice(); shortenIfEveryoneAnswered(); return null;
  }
  function state(id) {
    tick(); var q = quiz.questions[index], result = { phase: phase, title: quiz.title, questionIndex: index, total: quiz.questions.length, remainingMs: deadline ? Math.max(0, deadline - now()) : 0 };
    if (q && (phase === 'question' || phase === 'answer' || phase === 'video')) {
      result.question = { text: q.text, options: q.options, image: q.image || '' };
      if (phase !== 'question') { result.question.correct = q.correct; }
      if (phase === 'video') { result.question.video = q.video; }
      result.answered = !!answers[id];
      if (id && answers[id]) { result.yourAnswer = answers[id].slice(); }
      result.answerCount = players.filter(function (player) { return !!answers[player.id]; }).length;
    }
    if (phase === 'finished') { result.results = results; }
    return result;
  }
  return { start: start, reset: reset, state: state, submit: submit, syncPlayers: syncPlayers, videoDone: function (number) { tick(); if (phase === 'video' && number === index) { beginQuestion(now()); return true; } return false; } };
};
