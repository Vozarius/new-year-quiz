'use strict';
var assert = require('assert');
var validate = require('../editor/format').validate;
var fs = require('fs');
var quiz = JSON.parse(fs.readFileSync('examples/quiz.json', 'utf8').replace(/^\uFEFF/, ''));
assert.deepStrictEqual(validate(quiz), []);
assert.deepStrictEqual(JSON.parse(JSON.stringify(quiz)), quiz);
function rejected(change, expected) { var copy = JSON.parse(JSON.stringify(quiz)); change(copy); assert(validate(copy).some(function (msg) { return msg.indexOf(expected) >= 0; }), expected); }
rejected(function (q) { q.title = ' '; }, 'название');
rejected(function (q) { q.version = 2; }, 'version');
rejected(function (q) { q.questions[0].correct = [4]; }, 'индексом');
rejected(function (q) { q.questions[0].correct = [0, 0]; }, 'повторяется');
rejected(function (q) { q.questions[0].correct = []; }, 'правильный ответ');
rejected(function (q) { q.questions[0].options[0] = ''; }, 'введите текст');
rejected(function (q) { q.questions[0].extra = 'значение'; }, 'неизвестное поле');
console.log('OK: формат JSON, несколько ответов и ошибки валидации');
