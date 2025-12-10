// 由于没有使用 ES6 module import/export (因为目前是直接 script 引入)，
// 我们将常量挂载在全局或直接在 UIScene 中使用硬编码/全局变量。
// 为了保持一致性，我们假设这些常量已通过 window 或 global 访问，或者简单起见，
// 在此版本中我们先在 UIScene 内部定义，或者如果使用了 index.html 引入 constants.js 
// 并将其赋值给 window.CONSTANTS。

class UIScene extends Phaser.Scene {
    constructor() {
        super({ key: 'UIScene' });
    }

    create() {
        // HUD Container
        this.createHUD();

        // Upgrade Menu Container
        this.createUpgradeMenu();

        // Game Over Menu Container
        this.createGameOverMenu();

        // Listen for events from GameScene
        const gameScene = this.scene.get('GameScene');

        gameScene.events.on('update-hp', this.updateHP, this);
        gameScene.events.on('update-exp', this.updateExp, this);
        gameScene.events.on('level-up', this.showUpgradeMenu, this);
        gameScene.events.on('game-over', this.showGameOverMenu, this);

        // Clean up events on shutdown
        this.events.on('shutdown', () => {
            gameScene.events.off('update-hp', this.updateHP, this);
            gameScene.events.off('update-exp', this.updateExp, this);
            gameScene.events.off('level-up', this.showUpgradeMenu, this);
            gameScene.events.off('game-over', this.showGameOverMenu, this);
        });
    }

    createHUD() {
        this.uiContainer = this.add.container(10, 10);

        this.hpBarBg = this.add.rectangle(0, 0, 200, 20, 0x000000).setOrigin(0).setStrokeStyle(2, 0xffffff);
        this.rallyBarFill = this.add.rectangle(0, 0, 0, 20, 0xffff00).setOrigin(0).setAlpha(0.7);
        this.hpBarFill = this.add.rectangle(0, 0, 200, 20, 0xff0000).setOrigin(0);
        this.hpText = this.add.text(210, 2, "HP", { fontSize: '16px', fill: '#ff0000' });

        this.staminaBarBg = this.add.rectangle(0, 30, 150, 10, 0x000000).setOrigin(0).setStrokeStyle(1, 0xffffff);
        this.staminaBarFill = this.add.rectangle(0, 30, 150, 10, 0x00ff00).setOrigin(0);

        this.soulText = this.add.text(0, 50, 'LV.1 | SOULS: 0/10', {
            fontSize: '20px', fill: '#00ffff', stroke: '#000000', strokeThickness: 3
        });

        this.uiContainer.add([
            this.hpBarBg, this.rallyBarFill, this.hpBarFill, this.hpText,
            this.staminaBarBg, this.staminaBarFill, this.soulText
        ]);
    }

    updateHP(data) {
        // data: { current, max, rally, stamina, maxStamina }
        const hpPercent = Phaser.Math.Clamp(data.current / data.max, 0, 1);
        this.hpBarFill.width = 200 * hpPercent;

        const totalHealth = data.current + data.rally;
        const rallyPercent = Phaser.Math.Clamp(totalHealth / data.max, 0, 1);
        this.rallyBarFill.width = 200 * rallyPercent;

        const stamPercent = Phaser.Math.Clamp(data.stamina / data.maxStamina, 0, 1);
        this.staminaBarFill.width = 150 * stamPercent;
    }

    updateExp(data) {
        // data: { level, exp, next }
        this.soulText.setText(`LV.${data.level} | SOULS: ${data.exp}/${data.next}`);
    }

    createUpgradeMenu() {
        this.upgradeElements = [];
        const bg = this.add.rectangle(400, 300, 800, 600, 0x000000, 0.8).setDepth(2000).setInteractive();
        const title = this.add.text(400, 150, "CHOOSE YOUR PATH", { fontSize: '40px', color: '#ffd700', fontStyle: 'bold' }).setOrigin(0.5).setDepth(2001);

        this.upgradeElements.push(bg, title);

        const btnY = [250, 350, 450];
        const btnTypes = ['berserk', 'parry', 'stats'];
        const btnTexts = [
            "Path of BERSERKER (Rally Health & Double DMG Taken)",
            "Path of EXECUTOR (Kick Master - Fast Cooldown)",
            "Basic Training (Stats UP)"
        ];

        for (let i = 0; i < 3; i++) {
            const btnBg = this.add.rectangle(400, btnY[i], 550, 60, 0x444444).setDepth(2001).setInteractive({ useHandCursor: true });
            const btnText = this.add.text(400, btnY[i], btnTexts[i], { fontSize: '20px', color: '#ffffff' }).setOrigin(0.5).setDepth(2001);

            btnBg.on('pointerover', () => btnBg.setFillStyle(0x666666));
            btnBg.on('pointerout', () => btnBg.setFillStyle(0x444444));

            const type = btnTypes[i];
            btnBg.on('pointerdown', (pointer) => {
                pointer.event.stopPropagation();
                this.selectUpgrade(type);
            });

            this.upgradeElements.push(btnBg, btnText);
        }

        this.toggleUpgradeMenu(false);
    }

    toggleUpgradeMenu(visible) {
        this.upgradeElements.forEach(el => el.setVisible(visible));
    }

    showUpgradeMenu() {
        this.toggleUpgradeMenu(true);
    }

    selectUpgrade(type) {
        this.toggleUpgradeMenu(false);
        const gameScene = this.scene.get('GameScene');
        gameScene.events.emit('select-upgrade', type);
    }

    createGameOverMenu() {
        this.gameOverElements = [];
        const bg = this.add.rectangle(400, 300, 800, 600, 0x000000, 0.9).setDepth(3000).setInteractive();
        const title = this.add.text(400, 200, "YOU DIED", { fontSize: '80px', color: '#ff0000', fontStyle: 'bold', fontFamily: 'serif' }).setOrigin(0.5).setDepth(3001);

        const btnBg = this.add.rectangle(400, 400, 200, 60, 0x333333).setDepth(3001).setInteractive({ useHandCursor: true });
        const btnText = this.add.text(400, 400, "TRY AGAIN", { fontSize: '24px' }).setOrigin(0.5).setDepth(3001);

        btnBg.on('pointerover', () => btnBg.setFillStyle(0x555555));
        btnBg.on('pointerout', () => btnBg.setFillStyle(0x333333));
        btnBg.on('pointerdown', () => {
            const gameScene = this.scene.get('GameScene');
            gameScene.events.emit('restart-game');
            this.toggleGameOverMenu(false);
        });

        this.gameOverElements.push(bg, title, btnBg, btnText);
        this.toggleGameOverMenu(false);
    }

    showGameOverMenu() {
        this.toggleGameOverMenu(true);
    }

    toggleGameOverMenu(visible) {
        this.gameOverElements.forEach(el => el.setVisible(visible));
    }
}
