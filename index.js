const http = require('http');
const EventEmitter = require('events');
const logger = require('./logger');

// Вычисляет число Пи с заданным количеством знаков после запятой
function calculatePi(decimals) {
  let pi = 3;
  let sign = 1;
  for (let i = 2; i < 2000000; i += 2) {
    pi += sign * 4 / (i * (i + 1) * (i + 2));
    sign = -sign;
  }
  return pi.toString().slice(0, decimals + 2);
}

// Обработчик заказов: проходит этапы с помощью событий и таймеров
class OrderHandler extends EventEmitter {
  processOrder(orderId) {
    // Заказ начат
    this.emit('order:start', orderId);

    // Через 2 секунды - этап обработки
    setTimeout(() => {
      this.emit('order:processing', orderId, 'Идёт обработка...');

      // Ещё через 2 секунды - заказ завершён со случайной суммой от 100 до 1000
      setTimeout(() => {
        const sum = Math.floor(Math.random() * 901) + 100;
        this.emit('order:complete', orderId, sum);
      }, 2000);
    }, 2000);
  }
}

// HTTP-сервер, который сообщает о своей работе через события
class AppServer extends EventEmitter {
  constructor() {
    super();
    this.orders = new OrderHandler();

    this.server = http.createServer((req, res) => {
      // Сообщаем о каждом входящем запросе
      this.emit('request:received', { url: req.url, method: req.method });
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });

      // Запрос вида GET /order/<id> запускает обработку заказа
      const match = req.url.match(/^\/order\/(\w+)$/);
      if (req.method === 'GET' && match) {
        this.orders.processOrder(match[1]);
        res.end(`Заказ #${match[1]} принят в обработку`);
        return;
      }

      // Ответ на все остальные запросы
      res.end('Hello from Event-Driven Server!');
    });
  }

  // Запуск сервера на указанном порту
  start(port) {
    this.server.listen(port, () => {
      this.emit('server:started', port);
    });
  }

  // Остановка сервера
  stop() {
    this.server.close(() => {
      this.emit('server:stopped');
    });
    // Закрываем открытые соединения, чтобы сервер остановился сразу
    this.server.closeAllConnections();
  }
}

const app = new AppServer();

// Подключаем запись событий в файл
logger.setupLogger(app);

// Обработчики событий сервера
app.on('server:started', (port) => {
  console.log(`🚀 Сервер запущен на порту ${port}`);
});

app.on('request:received', (request) => {
  console.log(`📨 Получен запрос: ${request.method} ${request.url}`);
});

app.on('server:stopped', () => {
  console.log('🛑 Сервер остановлен');
});

// Обработчики событий заказа
app.orders.on('order:start', (orderId) => {
  console.log(`[order:start] Заказ #${orderId} начат`);
});

app.orders.on('order:processing', (orderId, text) => {
  console.log(`[order:processing] Заказ #${orderId}: ${text}`);
});

app.orders.on('order:complete', (orderId, sum) => {
  const pi = calculatePi(7);
  console.log(`💰 Заказ #${orderId} завершён на сумму ${sum} руб. PI = ${pi}`);
});

app.start(3000);

// Эмуляция остановки через 10 секунд
setTimeout(() => {
  app.stop();
}, 10000);
