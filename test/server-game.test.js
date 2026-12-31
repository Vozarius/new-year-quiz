'use strict';
var assert = require('assert');
var path = require('path');
var child = require('child_process').spawn(process.execPath, ['server/server.js'], { env: Object.assign({}, process.env, { PORT: '39075', QUIZ_FILE: path.join(process.cwd(), 'test/quiz-fixture.json'), QUESTION_SECONDS: '0.5', ANSWER_SECONDS: '0.5', VIDEO_MAX_SECONDS: '5' }), stdio: ['ignore', 'pipe', 'inherit'] });
var base = 'http://127.0.0.1:39075';
async function api(url, data) { var res = await fetch(base + url, data ? { method: 'POST', body: JSON.stringify(data) } : {}); return { status: res.status, data: await res.json() }; }
async function waitFor(phase) { var start = Date.now(), response; while (Date.now() - start < 3000) { response = await api('/api/state'); if (response.data.phase === phase) { return response.data; } await new Promise(function (resolve) { setTimeout(resolve, 25); }); } throw new Error('Не дождались состояния: ' + phase); }
async function run() {
  var joined = await api('/api/join', {}), id = joined.data.id;
  var started = await api('/api/ready', { id: id, ready: true }); assert.strictEqual(started.data.state.phase, 'question');
  assert.strictEqual(started.data.state.question.correct, undefined); assert.strictEqual(started.data.state.question.video, undefined);
  var answer = await api('/api/answer', { id: id, questionIndex: 0, answers: [0] }); assert.strictEqual(answer.status, 200);
  var reveal = await waitFor('answer'); assert.deepStrictEqual(reveal.question.correct, [0]); assert.strictEqual(reveal.players[0].score, 1);
  assert.strictEqual((await api('/api/answer', { id: id, questionIndex: 0, answers: [0] })).status, 400);
  var video = await waitFor('video'); assert.strictEqual(video.question.video, '/media/test.mp4');
  assert.strictEqual((await api('/api/video-done', { questionIndex: 9 })).data.advanced, false);
  assert.strictEqual((await api('/api/video-done', { questionIndex: 0 })).data.advanced, true);
  assert.strictEqual((await api('/api/state')).data.questionIndex, 1);
  await waitFor('finished'); console.log('OK: HTTP-раунд от готовности до результата, таймеры, видео и поздний ответ');
}
child.stdout.once('data', function () { run().then(function () { child.kill(); }, function (err) { console.error(err); child.kill(); process.exitCode = 1; }); });
child.on('error', function (err) { console.error(err); process.exitCode = 1; });
setTimeout(function () { if (!child.killed) { console.error('Тайм-аут теста'); child.kill(); process.exitCode = 1; } }, 12000).unref();
