const EventEmitter = require('events');

// Отслеживает действия пользователей через событие 'user:action'
class UserTracker extends EventEmitter {
  trackAction(userId, action, metadata) {
    // Передаём в событие объект с описанием действия
    this.emit('user:action', {
      userId: userId,
      action: action,
      timestamp: new Date().toISOString(),
      metadata: metadata,
      // Случайный идентификатор события
      id: Math.random().toString(36).substr(2, 9)
    });
  }
}

const tracker = new UserTracker();

// Обработчик выводит информацию о действии в консоль
tracker.on('user:action', (event) => {
  console.log(`👤 Пользователь ${event.userId} совершил действие "${event.action}"`);
  console.log(`   Время: ${event.timestamp}`);
  console.log(`   ID события: ${event.id}`);
  console.log(`   Доп. данные: ${JSON.stringify(event.metadata)}`);
  console.log('');
});

// Тестовые вызовы с разными параметрами
tracker.trackAction(1, 'login', { ip: '192.168.0.10', browser: 'Chrome' });
tracker.trackAction(2, 'purchase', { item: 'Книга', price: 450 });
tracker.trackAction(1, 'logout', { reason: 'timeout' });
tracker.trackAction(3, 'search', { query: 'node.js события' });
