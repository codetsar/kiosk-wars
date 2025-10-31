// Типы и интерфейсы для игры Kiosk Wars (JavaScript версия)

var PlayerId;
(function (PlayerId) {
    PlayerId[PlayerId["Player1"] = 1] = "Player1";
    PlayerId[PlayerId["Player2"] = 2] = "Player2";
})(PlayerId || (PlayerId = {}));

var TileType;
(function (TileType) {
    TileType["Empty"] = "empty";
    TileType["Kiosk"] = "kiosk";
    TileType["Territory"] = "territory";
})(TileType || (TileType = {}));

var TurnPhase;
(function (TurnPhase) {
    TurnPhase["Planning"] = "planning";
    TurnPhase["Action"] = "action";
    TurnPhase["AIThinking"] = "ai_thinking";
    TurnPhase["GameOver"] = "game_over";
})(TurnPhase || (TurnPhase = {}));

// Константы игры
var GAME_CONFIG = {
    boardWidth: 20,
    boardHeight: 20,
    actionsPerTurn: 3,
    kioskBuildCost: 50,
    territoryThreshold: 0.7, // 70%
    influenceRadius: 2
};

// Игроки
var PLAYERS = [
    {
        id: PlayerId.Player1,
        position: { x: 0, y: 19 }, // Левый верхний угол
        money: 100,
        territoryCount: 0,
        isAI: false,
        color: '#337ab7'
    },
    {
        id: PlayerId.Player2,
        position: { x: 19, y: 0 }, // Правый нижний угол
        money: 100,
        territoryCount: 0,
        isAI: true,
        color: '#d9534f'
    }
];

// Основной класс игры
var KioskWars = /** @class */ (function () {
    function KioskWars(canvas) {
        this.aiTimer = 0;
        this.AI_DELAY = 1000; // Задержка между действиями AI
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        
        // Инициализация
        this.initializeBoard();
        this.players = JSON.parse(JSON.stringify(PLAYERS));
        this.gameState = {
            currentTurn: 1,
            activePlayer: PlayerId.Player1,
            actionsRemaining: GAME_CONFIG.actionsPerTurn,
            phase: TurnPhase.Planning,
            isGameOver: false
        };

        this.setupEventListeners();
        this.startGame();
    }

    KioskWars.prototype.initializeBoard = function () {
        this.board = [];
        for (var y = 0; y < GAME_CONFIG.boardHeight; y++) {
            this.board[y] = [];
            for (var x = 0; x < GAME_CONFIG.boardWidth; x++) {
                this.board[y][x] = {
                    type: TileType.Empty,
                    influence: 0
                };
            }
        }
    };

    KioskWars.prototype.setupEventListeners = function () {
        var _this = this;
        this.canvas.addEventListener('click', function (e) { return _this.handleCanvasClick(e); });
        document.addEventListener('keydown', function (e) { return _this.handleKeyPress(e); });
        
        // Кнопка перезапуска
        var restartBtn = document.getElementById('restartButton');
        if (restartBtn) {
            restartBtn.addEventListener('click', function () { return _this.restartGame(); });
        }
    };

    KioskWars.prototype.handleCanvasClick = function (e) {
        if (this.gameState.isGameOver || this.gameState.phase !== TurnPhase.Action) {
            return;
        }

        var rect = this.canvas.getBoundingClientRect();
        var x = Math.floor((e.clientX - rect.left) / 40);
        var y = Math.floor((e.clientY - rect.top) / 40);

        if (this.isValidPosition(x, y)) {
            this.buildKiosk(x, y);
        }
    };

    KioskWars.prototype.handleKeyPress = function (e) {
        if (e.code === 'Space') {
            e.preventDefault();
            this.endTurn();
        } else if (e.code === 'KeyR') {
            e.preventDefault();
            this.restartGame();
        }
    };

    KioskWars.prototype.buildKiosk = function (x, y) {
        var activePlayer = this.getActivePlayer();
        
        // Проверяем, что клетка пуста и у игрока есть деньги
        if (this.board[y][x].type === TileType.Empty && 
            activePlayer.money >= GAME_CONFIG.kioskBuildCost) {
            
            // Создаем киоск
            this.board[y][x] = {
                type: TileType.Kiosk,
                kiosk: {
                    position: { x: x, y: y },
                    owner: this.gameState.activePlayer,
                    level: 1
                },
                influence: 1
            };

            // Тратим деньги
            activePlayer.money -= GAME_CONFIG.kioskBuildCost;
            
            // Уменьшаем количество действий
            this.gameState.actionsRemaining--;
            
            // Обновляем влияние на территории
            this.updateTerritoryInfluence();
            
            // Обновляем UI
            this.updateUI();
            
            // Проверяем победу
            this.checkVictory();
        }
    };

    KioskWars.prototype.updateTerritoryInfluence = function () {
        var _this = this;
        // Сбрасываем влияние
        for (var y = 0; y < GAME_CONFIG.boardHeight; y++) {
            for (var x = 0; x < GAME_CONFIG.boardWidth; x++) {
                if (this.board[y][x].type !== TileType.Kiosk) {
                    this.board[y][x].influence = 0;
                }
            }
        }

        // Пересчитываем влияние от киосков
        for (var y = 0; y < GAME_CONFIG.boardHeight; y++) {
            for (var x = 0; x < GAME_CONFIG.boardWidth; x++) {
                if (this.board[y][x].type === TileType.Kiosk) {
                    this.applyKioskInfluence(x, y, this.board[y][x].kiosk.owner);
                }
            }
        }

        // Обновляем счетчики территорий
        this.updateTerritoryCounts();
    };

    KioskWars.prototype.applyKioskInfluence = function (x, y, owner) {
        var radius = GAME_CONFIG.influenceRadius;
        
        for (var dy = -radius; dy <= radius; dy++) {
            for (var dx = -radius; dx <= radius; dx++) {
                var nx = x + dx;
                var ny = y + dy;
                
                if (this.isValidPosition(nx, ny)) {
                    var distance = Math.sqrt(dx * dx + dy * dy);
                    if (distance <= radius) {
                        var influence = 1 - (distance / radius);
                        this.board[ny][nx].influence = Math.max(
                            this.board[ny][nx].influence, 
                            influence
                        );
                        this.board[ny][nx].territory = owner;
                    }
                }
            }
        }
    };

    KioskWars.prototype.updateTerritoryCounts = function () {
        var _this = this;
        // Сбрасываем счетчики
        this.players.forEach(function (player) { return player.territoryCount = 0; });

        // Подсчитываем территории
        for (var y = 0; y < GAME_CONFIG.boardHeight; y++) {
            for (var x = 0; x < GAME_CONFIG.boardWidth; x++) {
                var tile = this.board[y][x];
                if (tile.influence > 0.5 && tile.territory) {
                    var player = this.players.find(function (p) { return p.id === tile.territory; });
                    if (player) {
                        player.territoryCount++;
                    }
                }
            }
        }
    };

    KioskWars.prototype.getActivePlayer = function () {
        return this.players.find(function (p) { return p.id === this.gameState.activePlayer; }.bind(this));
    };

    KioskWars.prototype.isValidPosition = function (x, y) {
        return x >= 0 && x < GAME_CONFIG.boardWidth && 
               y >= 0 && y < GAME_CONFIG.boardHeight;
    };

    KioskWars.prototype.checkVictory = function () {
        var totalTiles = GAME_CONFIG.boardWidth * GAME_CONFIG.boardHeight;
        var victoryThreshold = Math.floor(totalTiles * GAME_CONFIG.territoryThreshold);

        for (var _i = 0, _a = this.players; _i < _a.length; _i++) {
            var player = _a[_i];
            if (player.territoryCount >= victoryThreshold) {
                this.gameState.winner = player.id;
                this.gameState.isGameOver = true;
                this.gameState.phase = TurnPhase.GameOver;
                this.updateUI();
                this.showVictoryMessage(player.id);
                break;
            }
        }
    };

    KioskWars.prototype.showVictoryMessage = function (winner) {
        var winnerText = document.getElementById('winnerText');
        var winnerMessage = document.getElementById('winnerMessage');
        
        if (winnerText && winnerMessage) {
            if (winner === PlayerId.Player1) {
                winnerText.textContent = '🎉 ИГРОК 1 ПОБЕДИЛ!';
            } else {
                winnerText.textContent = '🤖 AI БОТ ПОБЕДИЛ!';
            }
            winnerMessage.style.display = 'block';
        }
    };

    KioskWars.prototype.endTurn = function () {
        if (this.gameState.isGameOver) return;

        // Переключаем игрока
        this.gameState.activePlayer = this.gameState.activePlayer === PlayerId.Player1 
            ? PlayerId.Player2 : PlayerId.Player1;
        
        // Сбрасываем действия и увеличиваем ход
        this.gameState.actionsRemaining = GAME_CONFIG.actionsPerTurn;
        if (this.gameState.activePlayer === PlayerId.Player1) {
            this.gameState.currentTurn++;
        }

        // Устанавливаем фазу
        var activePlayer = this.getActivePlayer();
        if (activePlayer.isAI) {
            this.gameState.phase = TurnPhase.AIThinking;
        } else {
            this.gameState.phase = TurnPhase.Planning;
        }

        this.updateUI();
    };

    KioskWars.prototype.updateUI = function () {
        var activePlayer = this.getActivePlayer();
        
        // Обновляем информацию о ходе
        var turnText = document.getElementById('turnText');
        var actionsText = document.getElementById('actionsText');
        
        if (turnText) {
            var playerName = activePlayer.isAI ? 'AI Бот' : 'Игрок 1';
            var phaseText = this.getPhaseText();
            turnText.textContent = "Ход: " + this.gameState.currentTurn + " | Активный: " + playerName + " | Фаза: " + phaseText;
        }
        
        if (actionsText) {
            actionsText.textContent = "Действий осталось: " + this.gameState.actionsRemaining;
        }

        // Обновляем статистику игроков
        var player1 = this.players.find(function (p) { return p.id === PlayerId.Player1; });
        var player2 = this.players.find(function (p) { return p.id === PlayerId.Player2; });

        var player1Money = document.getElementById('player1Money');
        var player1Territory = document.getElementById('player1Territory');
        var player2Money = document.getElementById('player2Money');
        var player2Territory = document.getElementById('player2Territory');

        if (player1Money) player1Money.textContent = player1.money.toFixed(1) + "$";
        if (player1Territory) player1Territory.textContent = player1.territoryCount.toString();
        if (player2Money) player2Money.textContent = player2.money.toFixed(1) + "$";
        if (player2Territory) player2Territory.textContent = player2.territoryCount.toString();

        // Обновляем статусы игроков
        this.updatePlayerStatus();
    };

    KioskWars.prototype.updatePlayerStatus = function () {
        var playerInfo = document.getElementById('playerInfo');
        if (!playerInfo) return;

        var playerElements = playerInfo.querySelectorAll('.player');
        playerElements.forEach(function (element, index) {
            var player = this.players[index];
            if (player.id === this.gameState.activePlayer && !player.isAI) {
                element.classList.add('active-player');
            } else {
                element.classList.remove('active-player');
            }
        }.bind(this));
    };

    KioskWars.prototype.getPhaseText = function () {
        switch (this.gameState.phase) {
            case TurnPhase.Planning: return 'Планирование';
            case TurnPhase.Action: return 'Действие';
            case TurnPhase.AIThinking: return 'Думает...';
            case TurnPhase.GameOver: return 'Игра окончена';
            default: return 'Неизвестно';
        }
    };

    KioskWars.prototype.performAIMove = function () {
        var aiPlayer = this.getActivePlayer();
        if (!aiPlayer.isAI || this.gameState.actionsRemaining === 0) {
            return;
        }

        // Простая AI логика: строит киоск рядом с собой
        var moves = this.getPossibleAIMoves(aiPlayer);
        if (moves.length > 0) {
            var randomMove = moves[Math.floor(Math.random() * moves.length)];
            this.buildKiosk(randomMove.position.x, randomMove.position.y);
        }
    };

    KioskWars.prototype.getPossibleAIMoves = function (player) {
        var moves = [];
        var radius = 3;

        for (var dy = -radius; dy <= radius; dy++) {
            for (var dx = -radius; dx <= radius; dx++) {
                var x = player.position.x + dx;
                var y = player.position.y + dy;
                
                if (this.isValidPosition(x, y) && 
                    this.board[y][x].type === TileType.Empty && 
                    player.money >= GAME_CONFIG.kioskBuildCost) {
                    moves.push({
                        type: 'build',
                        position: { x: x, y: y }
                    });
                }
            }
        }

        return moves;
    };

    KioskWars.prototype.restartGame = function () {
        this.initializeBoard();
        this.players = JSON.parse(JSON.stringify(PLAYERS));
        this.gameState = {
            currentTurn: 1,
            activePlayer: PlayerId.Player1,
            actionsRemaining: GAME_CONFIG.actionsPerTurn,
            phase: TurnPhase.Planning,
            isGameOver: false
        };

        // Скрываем сообщение о победе
        var winnerMessage = document.getElementById('winnerMessage');
        if (winnerMessage) {
            winnerMessage.style.display = 'none';
        }

        this.updateUI();
    };

    KioskWars.prototype.startGame = function () {
        this.updateUI();
        this.gameLoop();
    };

    KioskWars.prototype.gameLoop = function () {
        var _this = this;
        // Обработка AI
        if (this.gameState.phase === TurnPhase.AIThinking && !this.gameState.isGameOver) {
            this.aiTimer += 16; // Примерно 60 FPS
            
            if (this.aiTimer >= this.AI_DELAY) {
                this.aiTimer = 0;
                
                if (this.gameState.actionsRemaining > 0) {
                    this.performAIMove();
                    
                    if (this.gameState.actionsRemaining === 0) {
                        this.gameState.phase = TurnPhase.Planning;
                        this.endTurn();
                    }
                } else {
                    this.gameState.phase = TurnPhase.Planning;
                    this.endTurn();
                }
            }
        }

        // Переключение в фазу действия для игрока
        if (this.gameState.phase === TurnPhase.Planning && !this.gameState.isGameOver) {
            var activePlayer = this.getActivePlayer();
            if (!activePlayer.isAI) {
                this.gameState.phase = TurnPhase.Action;
                this.updateUI();
            }
        }

        // Рендеринг
        this.render();
        
        // Продолжаем игровой цикл
        requestAnimationFrame(function () { return _this.gameLoop(); });
    };

    KioskWars.prototype.render = function () {
        this.clearCanvas();
        this.drawGrid();
        this.drawTerritories();
        this.drawKiosks();
        this.drawPlayers();
    };

    KioskWars.prototype.clearCanvas = function () {
        this.ctx.fillStyle = '#f0f0f0';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    };

    KioskWars.prototype.drawGrid = function () {
        this.ctx.strokeStyle = '#ddd';
        this.ctx.lineWidth = 1;

        // Вертикальные линии
        for (var x = 0; x <= GAME_CONFIG.boardWidth; x++) {
            this.ctx.beginPath();
            this.ctx.moveTo(x * 40, 0);
            this.ctx.lineTo(x * 40, this.canvas.height);
            this.ctx.stroke();
        }

        // Горизонтальные линии
        for (var y = 0; y <= GAME_CONFIG.boardHeight; y++) {
            this.ctx.beginPath();
            this.ctx.moveTo(0, y * 40);
            this.ctx.lineTo(this.canvas.width, y * 40);
            this.ctx.stroke();
        }
    };

    KioskWars.prototype.drawTerritories = function () {
        for (var y = 0; y < GAME_CONFIG.boardHeight; y++) {
            for (var x = 0; x < GAME_CONFIG.boardWidth; x++) {
                var tile = this.board[y][x];
                if (tile.influence > 0.1) {
                    var player = this.players.find(function (p) { return p.id === tile.territory; });
                    if (player) {
                        this.ctx.fillStyle = this.hexToRgba(player.color, tile.influence * 0.3);
                        this.ctx.fillRect(x * 40, y * 40, 40, 40);
                    }
                }
            }
        }
    };

    KioskWars.prototype.drawKiosks = function () {
        for (var y = 0; y < GAME_CONFIG.boardHeight; y++) {
            for (var x = 0; x < GAME_CONFIG.boardWidth; x++) {
                var tile = this.board[y][x];
                if (tile.type === TileType.Kiosk && tile.kiosk) {
                    var player = this.players.find(function (p) { return p.id === tile.kiosk.owner; });
                    if (player) {
                        // Рисуем киоск
                        this.ctx.fillStyle = player.color;
                        this.ctx.fillRect(x * 40 + 5, y * 40 + 5, 30, 30);
                        
                        // Контур
                        this.ctx.strokeStyle = '#333';
                        this.ctx.lineWidth = 2;
                        this.ctx.strokeRect(x * 40 + 5, y * 40 + 5, 30, 30);
                        
                        // Уровень киоска
                        this.ctx.fillStyle = '#fff';
                        this.ctx.font = '12px Arial';
                        this.ctx.textAlign = 'center';
                        this.ctx.fillText(
                            tile.kiosk.level.toString(),
                            x * 40 + 20,
                            y * 40 + 25
                        );
                    }
                }
            }
        }
    };

    KioskWars.prototype.drawPlayers = function () {
        var _this = this;
        this.players.forEach(function (player) {
            // Рисуем токен игрока
            _this.ctx.fillStyle = player.color;
            _this.ctx.beginPath();
            _this.ctx.arc(
                player.position.x * 40 + 20,
                player.position.y * 40 + 20,
                15,
                0,
                2 * Math.PI
            );
            _this.ctx.fill();
            
            // Контур
            _this.ctx.strokeStyle = '#333';
            _this.ctx.lineWidth = 3;
            _this.ctx.stroke();
            
            // Индикатор активного игрока
            if (player.id === _this.gameState.activePlayer && !player.isAI) {
                _this.ctx.strokeStyle = '#ffd700';
                _this.ctx.lineWidth = 5;
                _this.ctx.beginPath();
                _this.ctx.arc(
                    player.position.x * 40 + 20,
                    player.position.y * 40 + 20,
                    18,
                    0,
                    2 * Math.PI
                );
                _this.ctx.stroke();
            }
        });
    };

    KioskWars.prototype.hexToRgba = function (hex, alpha) {
        var r = parseInt(hex.slice(1, 3), 16);
        var g = parseInt(hex.slice(3, 5), 16);
        var b = parseInt(hex.slice(5, 7), 16);
        return "rgba(" + r + ", " + g + ", " + b + ", " + alpha + ")";
    };

    return KioskWars;
}());

// Инициализация игры когда страница загружена
document.addEventListener('DOMContentLoaded', function () {
    var canvas = document.getElementById('gameCanvas');
    if (canvas) {
        new KioskWars(canvas);
    }
});