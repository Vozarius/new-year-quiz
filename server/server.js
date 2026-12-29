'use strict';
var http = require('http');
var fs = require('fs');
var path = require('path');
var port = Number(process.env.PORT || 3000);
var files = { '/': ['index.html', 'text/html; charset=utf-8'], '/index.html': ['index.html', 'text/html; charset=utf-8'], '/style.css': ['style.css', 'text/css; charset=utf-8'], '/app.js': ['app.js', 'application/javascript; charset=utf-8'] };
http.createServer(function (req, res) {
  var pathname = req.url.split('?')[0];
  if (req.method !== 'GET') { res.writeHead(405); res.end(); return; }
  if (pathname === '/api/hello') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ok: true, service: 'new-year-quiz' }));
    return;
  }
  if (!files[pathname]) { res.writeHead(404); res.end('Not found'); return; }
  fs.readFile(path.join(__dirname, '..', 'app', files[pathname][0]), function (err, data) {
    if (err) { res.writeHead(500); res.end('Server error'); return; }
    res.writeHead(200, { 'Content-Type': files[pathname][1], 'Cache-Control': 'no-store' });
    res.end(data);
  });
}).listen(port, '0.0.0.0', function () { console.log('Сервер запущен на порту ' + port); });
