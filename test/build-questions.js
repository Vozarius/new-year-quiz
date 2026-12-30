'use strict';
var fs = require('fs');
var lines = fs.readFileSync('examples/questions-source.txt', 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/);
var pictures = ['holiday', 'holiday', 'feast', 'winter', 'winter', 'holiday', 'world', 'holiday', 'winter', 'holiday'];
var questions = lines.map(function (line, index) {
  var parts = line.split('|');
  if (parts.length !== 5) { throw new Error('Invalid question line ' + (index + 1)); }
  var answer = parts[1], options = parts.slice(1), shift = index % 4;
  for (var j = 0; j < shift; j++) { options.push(options.shift()); }
  return { text: parts[0], options: options, correct: [options.indexOf(answer)], image: '/media/' + pictures[Math.floor(index / 20)] + '.png' };
});
if (questions.length !== 200) { throw new Error('Expected 200 questions, got ' + questions.length); }
var result = { version: 1, title: 'Новый год и Рождество — 200 вопросов для отбора', questions: questions };
var errors = require('../editor/format').validate(result);
if (errors.length) { throw new Error(errors.join('\n')); }
fs.writeFileSync('examples/new-year-200.json', JSON.stringify(result, null, 2) + '\n');
console.log('Создано вопросов: ' + questions.length);
