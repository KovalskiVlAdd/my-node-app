const fs = require('fs').promises;
const path = require('path');

// Если передан колбэк - вызываем его, если нет - возвращаем промис
function runHybrid(promise, callback) {
  if (callback) {
    promise.then((result) => callback(null, result)).catch((err) => callback(err));
    return;
  }
  return promise;
}

function errorText(err, filename) {
  if (err.code === 'ENOENT') return `Файл "${filename}" не найден`;
  if (err.code === 'EACCES') return `Нет доступа к файлу "${filename}"`;
  return err.message;
}

class HybridFileManager {
  constructor(baseDir = './data-hybrid') {
    this.baseDir = baseDir;
  }

  async _createFile(filename, content) {
    if (!filename) throw new Error('Не указано имя файла');
    await fs.mkdir(this.baseDir, { recursive: true });
    const filePath = path.join(this.baseDir, filename);
    await fs.writeFile(filePath, content, 'utf8');
    return filePath;
  }

  async _readFile(filename) {
    try {
      return await fs.readFile(path.join(this.baseDir, filename), 'utf8');
    } catch (err) {
      throw new Error(errorText(err, filename));
    }
  }

  async _deleteFile(filename) {
    try {
      await fs.unlink(path.join(this.baseDir, filename));
    } catch (err) {
      throw new Error(errorText(err, filename));
    }
  }

  createFile(filename, content, callback) {
    return runHybrid(this._createFile(filename, content), callback);
  }

  readFile(filename, callback) {
    return runHybrid(this._readFile(filename), callback);
  }

  deleteFile(filename, callback) {
    return runHybrid(this._deleteFile(filename), callback);
  }
}

module.exports = HybridFileManager;
