class BootScene extends Phaser.Scene {
    constructor() { super('BootScene'); }

    preload() {
        this.load.json('manifest', 'assets/config/manifest.json');
        this.load.json('stats', 'assets/config/stats.json');
    }

    create() {
        this.scene.start('Preloader');
    }
}