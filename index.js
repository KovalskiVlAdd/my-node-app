const http = require('http');

const PORT = 3000;

const fullName = 'Ковалько Владислав Сергеевич';
const group = 'Группа 478';
const journalNumber = 8;

function calculatePi(decimals) {
  let pi = 3;
  let sign = 1;
  for (let i = 2; i < 2000000; i += 2) {
    pi += sign * 4 / (i * (i + 1) * (i + 2));
    sign = -sign;
  }
  return pi.toString().slice(0, decimals + 2);
}

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(`${fullName}\n${group}\n${calculatePi(journalNumber)}`);
});

server.listen(PORT, () => {
  console.log(`Сервер запущен на http://localhost:${PORT}`);
});
