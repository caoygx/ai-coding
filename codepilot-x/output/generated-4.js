<!-- index.html - 计算器界面 -->
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>计算器</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
      background: #f5f5f5;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    }

    .calculator {
      background: #fff;
      border-radius: 20px;
      box-shadow: 0 10px 40px rgba(0, 0, 0, 0.1);
      padding: 20px;
      width: 320px;
    }

    .display {
      background: #1c1c1c;
      color: #fff;
      border-radius: 10px;
      padding: 20px;
      text-align: right;
      font-size: 48px;
      font-weight: 300;
      min-height: 100px;
      display: flex;
      align-items: flex-end;
      justify-content: flex-end;
      word-break: break-all;
      word-wrap: break-word;
      margin-bottom: 20px;
    }

    .buttons {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
    }

    button {
      border: none;
      border-radius: 50%;
      font-size: 24px;
      font-weight: 500;
      cursor: pointer;
      width: 65px;
      height: 65px;
      transition: all 0.15s ease;
    }

    button:active {
      transform: scale(0.95);
    }

    .btn-gray {
      background: #a5a5a5;
      color: #000;
    }

    .btn-gray:hover {
      background: #d4d4d4;
    }

    .btn-dark {
      background: #333333;
      color: #fff;
    }

    .btn-dark:hover {
      background: #5e5e5e;
    }

    .btn-orange {
      background: #ff9500;
      color: #fff;
    }

    .btn-orange:hover {
      background: #ffaa33;
    }

    .btn-orange.active {
      background: #fff;
      color: #ff9500;
    }

    .btn-zero {
      grid-column: span 2;
      width: 100%;
      border-radius: 35px;
      text-align: left;
      padding-left: 28px;
    }
  </style>
</head>
<body>
  <div class="calculator">
    <div class="display" id="display">0</div>
    <div class="buttons">
      <button class="btn-gray" onclick="calc.clearAll(); updateDisplay();">AC</button>
      <button class="btn-gray" onclick="calc.toggleSign(); updateDisplay();">±</button>
      <button class="btn-gray" onclick="calc.percentage(); updateDisplay();">%</button>
      <button class="btn-orange" onclick="setOperator('÷')">÷</button>
      
      <button class="btn-dark" onclick="inputNumber('7')">7</button>
      <button class="btn-dark" onclick="inputNumber('8')">8</button>
      <button class="btn-dark" onclick="inputNumber('9')">9</button>
      <button class="btn-orange" onclick="setOperator('×')">×</button>
      
      <button class="btn-dark" onclick="inputNumber('4')">4</button>
      <button class="btn-dark" onclick="inputNumber('5')">5</button>
      <button class="btn-dark" onclick="inputNumber('6')">6</button>
      <button class="btn-orange" onclick="setOperator('-')">-</button>
      
      <button class="btn-dark" onclick="inputNumber('1')">1</button>
      <button class="btn-dark" onclick="inputNumber('2')">2</button>
      <button class="btn-dark" onclick="inputNumber('3')">3</button>
      <button class="btn-orange" onclick="setOperator('+')">+</button>
      
      <button class="btn-dark btn-zero" onclick="inputNumber('0')">0</button>
      <button class="btn-dark" onclick="calc.inputDecimal(); updateDisplay();">.</button>
      <button class="btn-orange" onclick="calculateResult()">=</button>
    </div>
  </div>

  <script src="calculator.js"></script>
  <script>
    const calc = new Calculator();
    const displayEl = document.getElementById('display');

    function updateDisplay() {
      let value = calc.getDisplay();
      // 限制显示长度
      if (value.length > 12) {
        value = parseFloat(value).toExponential(6);
      }
      displayEl.textContent = value;
    }

    function inputNumber(num) {
      try {
        calc.inputNumber(num);
        updateDisplay();
      } catch (e) {
        displayEl.textContent = 'Error';
      }
    }

    function setOperator(op) {
      try {
        calc.setOperator(op);
        updateDisplay();
      } catch (e) {
        displayEl.textContent = 'Error';
      }
    }

    function calculateResult() {
      try {
        const result = calc.calculate();
        updateDisplay();
      } catch (e) {
        displayEl.textContent = 'Error';
      }
    }

    // 键盘支持
    document.addEventListener('keydown', (e) => {
      const key = e.key;
      
      if (key >= '0' && key <= '9') {
        inputNumber(key);
      } else if (key === '.') {
        calc.inputDecimal();
        updateDisplay();
      } else if (key === '+' || key === '-') {
        setOperator(key);
      } else if (key === '*') {
        setOperator('×');
      } else if (key === '/') {
        setOperator('÷');
      } else if (key === 'Enter' || key === '=') {
        calculateResult();
      } else if (key === 'Escape') {
        calc.clearAll();
        updateDisplay();
      } else if (key === 'Backspace') {
        calc.clearEntry();
        updateDisplay();
      }
    });
  </script>
</body>
</html>
```