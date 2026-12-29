(function () {
  'use strict';
  var address = document.getElementById('address');
  var start = document.getElementById('start');
  var exit = document.getElementById('exit');
  var status = document.getElementById('status');
  var items = [address, start, exit];
  var selected = 1;
  var request = null;
  var storageKey = 'new-year-quiz-server';

  function select(index) {
    selected = (index + items.length) % items.length;
    items[selected].focus();
  }
  function show(message, type) {
    status.textContent = message;
    status.className = 'status' + (type ? ' ' + type : '');
  }
  function cancelRequest() {
    if (request) {
      var old = request;
      request = null;
      old.onreadystatechange = null;
      old.onerror = null;
      old.ontimeout = null;
      old.abort();
    }
  }
  function connect() {
    var url = address.value.replace(/^\s+|\s+$/g, '').replace(/\/+$/, '');
    if (!/^https?:\/\/[^\s\/?#]+$/i.test(url)) {
      show('Укажите адрес вида http://192.168.1.10:3000', 'error');
      select(0);
      return;
    }
    address.value = url;
    try { localStorage.setItem(storageKey, url); } catch (ignore) {}
    cancelRequest();
    show('Подключение к серверу…');
    try {
      var xhr = new XMLHttpRequest();
      request = xhr;
      xhr.open('GET', url + '/api/hello', true);
      xhr.timeout = 8000;
      xhr.onreadystatechange = function () {
        var response;
        if (xhr.readyState !== 4 || request !== xhr) { return; }
        request = null;
        if (xhr.status === 200) {
          try { response = JSON.parse(xhr.responseText); } catch (ignore) {}
          if (response && response.ok === true && response.service === 'new-year-quiz') {
            show('Подключение успешно! Сервер готов к игре.', 'success');
            return;
          }
        }
        show('Не удалось подключиться. Проверьте адрес и сервер.', 'error');
      };
      xhr.onerror = xhr.ontimeout = function () {
        if (request !== xhr) { return; }
        request = null;
        show('Не удалось подключиться. Проверьте сеть и адрес сервера.', 'error');
      };
      xhr.send();
    } catch (error) {
      request = null;
      show('Ошибка подключения. Проверьте адрес сервера.', 'error');
    }
  }
  function leave() {
    cancelRequest();
    try {
      if (window.tizen && tizen.application) {
        tizen.application.getCurrentApplication().exit();
        return;
      }
    } catch (ignore) {}
    if (window.history.length > 1) { window.history.back(); }
    else { show('Для выхода нажмите Back на пульте.'); }
  }
  try { address.value = localStorage.getItem(storageKey) || ''; } catch (ignore) {}
  start.onclick = connect;
  exit.onclick = leave;
  items.forEach(function (item, index) { item.onfocus = function () { selected = index; }; });
  document.addEventListener('keydown', function (event) {
    var code = event.keyCode;
    if (code === 10009 || code === 27 || code === 461 || (code === 8 && document.activeElement !== address)) {
      event.preventDefault();
      leave();
    } else if (code === 38 || code === 40) {
      event.preventDefault();
      select(selected + (code === 38 ? -1 : 1));
    } else if ((code === 37 || code === 39) && document.activeElement !== address) {
      event.preventDefault();
      select(selected + (code === 37 ? -1 : 1));
    } else if (code === 13 && document.activeElement !== address) {
      event.preventDefault();
      items[selected].click();
    }
  });
  select(1);
}());
