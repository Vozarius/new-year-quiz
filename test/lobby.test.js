'use strict';
var assert = require('assert');
var child = require('child_process').spawn(process.execPath, ['server/server.js'], { env: Object.assign({}, process.env, { PORT: '39073' }), stdio: ['ignore', 'pipe', 'inherit'] });
var base = 'http://127.0.0.1:39073';
async function api(path, data) { var res = await fetch(base + path, data ? { method: 'POST', body: JSON.stringify(data) } : {}); return { status: res.status, data: await res.json() }; }
async function test() {
  var hello = await api('/api/hello'); assert.strictEqual(hello.data.service, 'new-year-quiz');
  for (var url of ['/editor', '/editor/style.css', '/editor/format.js', '/editor/editor.js', '/examples/quiz.json', '/examples/new-year-200.json', '/media/holiday.png']) {
    var page = await fetch(base + url); assert.strictEqual(page.status, 200, url); assert.strictEqual(page.headers.get('cache-control'), 'no-store');
  }
  var media = await fetch(base + '/media/holiday.png', { headers: { Range: 'bytes=0-9' } }); assert.strictEqual(media.status, 206); assert.strictEqual((await media.arrayBuffer()).byteLength, 10);
  var family = await (await fetch(base + '/examples/new-year-2027.json')).json();
  assert.strictEqual(family.questions.length, 70);
  assert.deepStrictEqual(require('../editor/format').validate(family), []);
  for (var question of family.questions) {
    var image = await fetch(base + question.image);
    assert.strictEqual(image.status, 200, question.image);
    assert(/^image\//.test(image.headers.get('content-type')));
    assert((await image.arrayBuffer()).byteLength > 0);
  }
  for (var clip of ['music', 'bell', 'reveal', 'win']) {
    var audio = await fetch(base + '/media/' + clip + '.mp3', { headers: { Range: 'bytes=0-31' } });
    assert.strictEqual(audio.status, 206);
    assert.strictEqual(audio.headers.get('content-type'), 'audio/mpeg');
  }
  var players = [], response;
  for (var i = 0; i < 16; i++) { response = await api('/api/join', {}); assert.strictEqual(response.status, 200); players.push(response.data); }
  assert.strictEqual((await api('/api/join', {})).status, 409);
  for (i = 0; i < 15; i++) { response = await api('/api/ready', { id: players[i].id, ready: true }); assert.strictEqual(response.data.state.phase, 'lobby'); }
  response = await api('/api/ready', { id: players[15].id, ready: true }); assert.strictEqual(response.data.state.phase, 'question');
  assert.strictEqual(response.data.state.question.correct, undefined);
  response = await api('/api/answer', { id: players[0].id, questionIndex: 0, answers: [0] }); assert.strictEqual(response.status, 200); assert.strictEqual(response.data.state.answered, true);
  assert.strictEqual((await api('/api/answer', { id: players[0].id, questionIndex: 0, answers: [0] })).status, 400);
  response = await api('/api/pulse', { id: players[0].id }); assert.strictEqual(response.data.state.players.length, 16);
  response = await api('/api/join', { id: players[0].id }); assert.strictEqual(response.data.id, players[0].id);
  assert.strictEqual((await api('/api/ready', { id: 'invalid', ready: true })).status, 404);
  console.log('OK: 16 игроков, лимит, готовность, начало и переподключение');
}
child.stdout.once('data', function () { test().then(function () { child.kill(); }, function (err) { console.error(err); child.kill(); process.exitCode = 1; }); });
child.on('error', function (err) { console.error(err); process.exitCode = 1; });
setTimeout(function () { if (!child.killed) { console.error('Тайм-аут теста'); child.kill(); process.exitCode = 1; } }, 15000).unref();
