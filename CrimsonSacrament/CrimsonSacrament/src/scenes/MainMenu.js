console.log('MainMenu.js loaded, defining class MainMenu');
class MainMenu extends Phaser.Scene {
    constructor() {
        super('MainMenu');
    }

    create() {
        // Dark background
        this.add.rectangle(400, 300, 800, 600, 0x111111).setOrigin(0.5);

        // Title
        this.add.text(400, 200, 'THE CRIMSON SACRAMENT', {
            fontFamily: 'serif',
            fontSize: '64px',
            color: '#ff0000',
            fontStyle: 'bold',
            shadow: { offsetX: 4, offsetY: 4, color: '#000000', blur: 4, stroke: true, fill: true }
        }).setOrigin(0.5);

        this.add.text(400, 260, 'MVP BUILD', {
            fontFamily: 'monospace',
            fontSize: '24px',
            color: '#888888'
        }).setOrigin(0.5);

        // Subtitle / Flavour text
        this.add.text(400, 550, 'Press CLICK to Offer Your Flesh', {
            fontFamily: 'sans-serif',
            fontSize: '18px',
            color: '#ffffff',
            fontStyle: 'italic'
        }).setOrigin(0.5).setAlpha(0.7);

        // Start Button (Implicit click anywhere for now, or specific button)
        const btnBg = this.add.rectangle(400, 400, 200, 60, 0x333333).setInteractive({ useHandCursor: true });
        const btnText = this.add.text(400, 400, 'START PURGE', {
            fontSize: '24px',
            color: '#ffffff',
            fontFamily: 'sans-serif'
        }).setOrigin(0.5);

        btnBg.on('pointerover', () => {
            btnBg.setFillStyle(0x555555);
            btnText.setScale(1.1);
        });

        btnBg.on('pointerout', () => {
            btnBg.setFillStyle(0x333333);
            btnText.setScale(1.0);
        });

        btnBg.on('pointerdown', () => {
            this.scene.start('GameScene');
        });

        // Add some ambiance if possible (e.g. slight camera shake or mist effect placeholders)
        this.tweens.add({
            targets: [btnBg, btnText],
            alpha: { from: 0.8, to: 1 },
            yoyo: true,
            duration: 1500,
            repeat: -1
        });
    }
}
