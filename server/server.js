'use strict';
var http = require('http');
var fs = require('fs');
var path = require('path');
var crypto = require('crypto');
var qr = require('./qr');
var port = Number(process.env.PORT || 3000);
var players = [];
var quizPath = process.env.QUIZ_FILE || path.join(__dirname, '..', 'examples', 'new-year-2027.json');
var quiz = JSON.parse(fs.readFileSync(quizPath, 'utf8').replace(/^\uFEFF/, ''));
var quizErrors = require('../editor/format').validate(quiz);
if (quizErrors.length) { throw new Error('Ошибка файла викторины: ' + quizErrors.join('; ')); }
function seconds(name, fallback) { var n = Number(process.env[name]); return isFinite(n) && n > 0 ? n * 1000 : fallback * 1000; }
var game = require('./game')(quiz, { questionMs: seconds('QUESTION_SECONDS', 30), answerMs: seconds('ANSWER_SECONDS', 5), videoMaxMs: seconds('VIDEO_MAX_SECONDS', 120) });
var files = {
  '/examples/new-year-2027.json': ['examples/new-year-2027.json', 'application/json; charset=utf-8'],
  '/media/RussoOne-Regular.ttf': ['media/RussoOne-Regular.ttf', 'font/ttf'],
  '/examples/new-year-50.json': ['examples/new-year-50.json', 'application/json; charset=utf-8'],
  '/media/Lobster-Regular.ttf': ['media/Lobster-Regular.ttf', 'font/ttf'],
  '/': ['app/index.html', 'text/html; charset=utf-8'],
  '/index.html': ['app/index.html', 'text/html; charset=utf-8'],
  '/style.css': ['app/style.css', 'text/css; charset=utf-8'],
  '/app.js': ['app/app.js', 'application/javascript; charset=utf-8'],
  '/editor': ['editor/index.html', 'text/html; charset=utf-8'],
  '/editor/': ['editor/index.html', 'text/html; charset=utf-8'],
  '/editor/style.css': ['editor/style.css', 'text/css; charset=utf-8'],
  '/editor/format.js': ['editor/format.js', 'application/javascript; charset=utf-8'],
  '/editor/editor.js': ['editor/editor.js', 'application/javascript; charset=utf-8'],
  '/examples/quiz.json': ['examples/quiz.json', 'application/json; charset=utf-8'],
  '/examples/new-year-200.json': ['examples/new-year-200.json', 'application/json; charset=utf-8'],
  '/media/holiday.png': ['media/holiday.png', 'image/png'],
  '/media/feast.png': ['media/feast.png', 'image/png'],
  '/media/winter.png': ['media/winter.png', 'image/png'],
  '/media/world.png': ['media/world.png', 'image/png'],
  '/play': ['player/index.html', 'text/html; charset=utf-8'],
  '/player.js': ['player/player.js', 'application/javascript; charset=utf-8'],
  '/player.css': ['player/player.css', 'text/css; charset=utf-8']
};
function clean() {
  var now = Date.now(), previous = players.length;
  players = players.filter(function (p) { return now - p.seen < 45000; });
  if (previous && !players.length) { game.reset(); }
  else if (players.length < previous) {
    game.syncPlayers(players);
    if (game.state().phase === 'lobby' && players.every(function (p) { return p.ready; })) { game.start(players); }
  }
}
function state(id) { clean(); var current = game.state(id); current.players = players.map(function (p) { return { name: p.name, ready: p.ready, score: p.score || 0 }; }); current.maxPlayers = 16; return current; }
function send(res, status, data) { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(data)); }
function find(id) { return players.filter(function (p) { return p.id === id; })[0]; }
function body(req, cb) { var s = ''; req.on('data', function (chunk) { s += chunk; if (s.length > 4096) { req.destroy(); } }); req.on('end', function () { try { cb(JSON.parse(s || '{}')); } catch (e) { cb({}); } }); }
http.createServer(function (req, res) {
  var pathname = req.url.split('?')[0];
  if (req.method === 'GET' && /^\/media\/rebus[0-9]{1,3}\.svg$/.test(pathname)) {
    fs.readFile(path.join(__dirname, '..', pathname), function (err, data) {
      if (err) { send(res, 404, { error: 'Ребус не найден' }); return; }
      res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Content-Security-Policy': "default-src 'none'; sandbox", 'Cache-Control': 'no-store' });
      res.end(data);
    }); return;
  }
  if (req.method === 'GET' && /^\/media\/[a-zA-Z0-9_-][a-zA-Z0-9._-]*\.(png|jpe?g|webp|gif|mp4|mp3|webm)$/i.test(pathname) && pathname.indexOf('..') === -1) {
    var file = path.join(__dirname, '..', pathname), ext = path.extname(pathname).toLowerCase();
    var types = { '.mp3': 'audio/mpeg', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.mp4': 'video/mp4', '.webm': 'video/webm' };
    fs.stat(file, function (err, info) {
      if (err || !info.isFile()) { send(res, 404, { error: 'Медиафайл не найден' }); return; }
      var start = 0, end = info.size - 1, code = 200, range = req.headers.range, match, headers = { 'Content-Type': types[ext], 'Cache-Control': 'no-store', 'Accept-Ranges': 'bytes' };
      if (range) {
        match = /^bytes=(\d+)-(\d*)$/.exec(range);
        if (!match || Number(match[1]) >= info.size || (match[2] && Number(match[2]) < Number(match[1]))) { res.writeHead(416, { 'Content-Range': 'bytes */' + info.size }); res.end(); return; }
        start = Number(match[1]); end = match[2] ? Math.min(Number(match[2]), end) : end; code = 206; headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + info.size;
      }
      headers['Content-Length'] = Math.max(0, end - start + 1); res.writeHead(code, headers);
      if (!info.size) { res.end(); return; }
      var stream = fs.createReadStream(file, { start: start, end: end }); stream.on('error', function () { res.destroy(); }); stream.pipe(res);
    }); return;
  }
  if (req.method === 'GET' && pathname === '/api/hello') { send(res, 200, { ok: true, service: 'new-year-quiz' }); return; }
  if (req.method === 'GET' && pathname === '/api/state') { send(res, 200, state()); return; }
  if (req.method === 'GET' && pathname === '/api/qr') {
    try {
      var match = /(?:\?|&)url=([^&]*)/.exec(req.url), url = match ? decodeURIComponent(match[1]) : '';
      if (!/^https?:\/\/[^\s\/?#]+\/play$/i.test(url)) { throw new Error('Invalid URL'); }
      var svg = qr(url); res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }); res.end(svg);
    } catch (e) { send(res, 400, { error: 'Некорректный адрес QR-кода' }); } return;
  }
  if (req.method === 'POST' && pathname.indexOf('/api/') === 0) {
    body(req, function (input) {
      clean(); var player = find(input.id);
      if (pathname === '/api/join') {
        if (player) { player.seen = Date.now(); send(res, 200, { id: player.id, name: player.name, ready: player.ready, state: state(player.id) }); return; }
        if (game.state().phase !== 'lobby') { send(res, 409, { error: 'Игра уже началась.' }); return; }
        if (players.length >= 16) { send(res, 409, { error: 'Все 16 мест заняты.' }); return; }
        var used = Object.create(null); players.forEach(function (p) { used[p.name.toLowerCase()] = true; }); var number = 1; while (used['игрок ' + number]) { number++; }
        player = { id: crypto.randomBytes(16).toString('hex'), name: 'Игрок ' + number, ready: false, seen: Date.now() }; players.push(player);
        send(res, 200, { id: player.id, name: player.name, ready: player.ready, state: state(player.id) }); return;
      }
      if (pathname === '/api/video-done') { send(res, 200, { advanced: game.videoDone(input.questionIndex), state: state() }); return; }
      if (pathname === '/api/pulse' || pathname === '/api/ready' || pathname === '/api/leave') {
        if (!player) { send(res, 404, { error: 'Подключение потеряно. Обновите страницу.' }); return; }
        player.seen = Date.now();
        if (pathname === '/api/leave') {
          players = players.filter(function (p) { return p !== player; });
          if (!players.length) { game.reset(); }
          else {
            game.syncPlayers(players);
            if (game.state().phase === 'lobby' && players.every(function (p) { return p.ready; })) { game.start(players); }
          }
        }
        if (pathname === '/api/ready' && game.state().phase === 'lobby') {
          if (input.ready && input.name !== undefined) {
            var nickname = typeof input.name === 'string' ? input.name.trim().replace(/\s+/g, ' ') : '';
            if (!nickname || nickname.length > 16 || /[\x00-\x1f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/.test(nickname)) {
              send(res, 400, { error: 'Введите имя от 1 до 16 символов.' }); return;
            }
            if (players.some(function (p) { return p !== player && p.name.toLowerCase() === nickname.toLowerCase(); })) {
              send(res, 409, { error: 'Имя уже занято. Выберите другое.' }); return;
            }
            player.name = nickname;
          }
          player.ready = !!input.ready;
          if (players.every(function (p) { return p.ready; })) { game.start(players); }
        }
        send(res, 200, { name: player.name, ready: player.ready, state: state(player.id) }); return;
      }
      if (pathname === '/api/answer') {
        if (!player) { send(res, 404, { error: 'Подключение потеряно. Обновите страницу.' }); return; }
        player.seen = Date.now(); var problem = game.submit(player.id, input.questionIndex, input.answers);
        if (problem) { send(res, 400, { error: problem, state: state(player.id) }); return; }
        send(res, 200, { name: player.name, ready: player.ready, state: state(player.id) }); return;
      }
      send(res, 404, { error: 'Неизвестный запрос' });
    }); return;
  }
  if (req.method !== 'GET' || !files[pathname]) { send(res, 404, { error: 'Не найдено' }); return; }
  fs.readFile(path.join(__dirname, '..', files[pathname][0]), function (err, data) {
    if (err) { send(res, 500, { error: 'Ошибка сервера' }); return; }
    res.writeHead(200, { 'Content-Type': files[pathname][1], 'Cache-Control': 'no-store' }); res.end(data);
  });
}).listen(port, '0.0.0.0', function () { console.log('Сервер запущен на порту ' + port); });
