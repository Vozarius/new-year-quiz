'use strict';
var assert = require('assert');
var path = require('path');
var child = require('child_process').spawn(process.execPath, ['server/server.js'], {
  env: Object.assign({}, process.env, { PORT: '39076', QUIZ_FILE: path.join(process.cwd(), 'test/quiz-fixture.json'), QUESTION_SECONDS: '10', ANSWER_SECONDS: '0.5' }),
  stdio: ['ignore', 'pipe', 'inherit']
});
var base = 'http://127.0.0.1:39076';
async function api(url, data) {
  var response = await fetch(base + url, data ? { method: 'POST', body: JSON.stringify(data) } : {});
  return { status: response.status, data: await response.json() };
}
async function waitFor(phase) {
  var start = Date.now(), response;
  while (Date.now() - start < 4000) {
    response = await api('/api/state');
    if (response.data.phase === phase) { return response.data; }
    await new Promise(function (resolve) { setTimeout(resolve, 25); });
  }
  throw new Error('Не дождались состояния: ' + phase);
}
async function run() {
  var first = (await api('/api/join', {})).data.id;
  var second = (await api('/api/join', {})).data.id;
  assert.strictEqual((await api('/api/ready', { id: first, name: '  ', ready: true })).status, 400);
  var named = await api('/api/ready', { id: first, name: ' Лена ', ready: true });
  assert.strictEqual(named.data.name, 'Лена');
  assert.strictEqual((await api('/api/ready', { id: second, name: 'лена', ready: true })).status, 409);
  assert.strictEqual((await api('/api/ready', { id: second, ready: true })).data.state.phase, 'question');
  assert.strictEqual((await api('/api/answer', { id: first, questionIndex: 0, answers: [0, 1] })).status, 400);
  var partial = await api('/api/answer', { id: first, questionIndex: 0, answers: [0] });
  assert(partial.data.state.remainingMs > 1000, 'после одного ответа раунд продолжается');
  assert.deepStrictEqual(partial.data.state.yourAnswer, [0]);
  var spectator = await api('/api/state');
  assert.strictEqual(spectator.data.yourAnswer, undefined, 'ответ не виден на общем экране');
  var last = await api('/api/answer', { id: second, questionIndex: 0, answers: [1] });
  assert(last.data.state.remainingMs <= 1000, 'после последнего ответа остаётся секунда');
  var reveal = await waitFor('answer');
  assert.deepStrictEqual(reveal.question.correct, [0]);
  assert.strictEqual(reveal.players[0].score, 1);
  assert.strictEqual(reveal.players[1].score, 0);
  await waitFor('video');
  await api('/api/video-done', { questionIndex: 0 });
  await api('/api/answer', { id: first, questionIndex: 1, answers: [1] });
  var leave = await api('/api/leave', { id: second });
  assert(leave.data.state.remainingMs <= 1000, 'после выхода ожидающего игрока остаётся секунда');
  await waitFor('answer');
  console.log('OK: два игрока, досрочное завершение и выход через HTTP');
}
child.stdout.once('data', function () { run().then(function () { child.kill(); }, function (err) { console.error(err); child.kill(); process.exitCode = 1; }); });
child.on('error', function (err) { console.error(err); process.exitCode = 1; });
setTimeout(function () { if (!child.killed) { console.error('Тайм-аут теста'); child.kill(); process.exitCode = 1; } }, 12000).unref();
