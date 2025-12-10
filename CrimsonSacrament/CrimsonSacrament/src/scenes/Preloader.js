class Preloader extends Phaser.Scene {
    constructor() { super('Preloader'); }

    preload() {
        const manifest = this.cache.json.get('manifest');

        // 1. 加载图片
        manifest.sprites.forEach(sprite => {
            this.load.image(sprite.key, sprite.path);
        });

        // 2. 加载 Sprite Sheets
        if (manifest.spriteSheets) {
            manifest.spriteSheets.forEach(sheet => {
                this.load.spritesheet(sheet.key, sheet.path, {
                    frameWidth: sheet.frameWidth,
                    frameHeight: sheet.frameHeight
                });
            });
        }

        // 3. 加载音频
        if (manifest.audio) {
            manifest.audio.forEach(sound => {
                this.load.audio(sound.key, sound.path);
            });
        }
    }

    create() {
        this.generateSkeletonTextures();
        this.createAnims();
        this.scene.start('MainMenu');
    }

    generateSkeletonTextures() {
        // Skeleton Walk (程序化生成)
        let g = this.make.graphics({ x: 0, y: 0, add: false });
        g.fillStyle(0xaaaaaa);
        g.fillRect(26, 16, 12, 12);
        g.fillRect(28, 28, 8, 20);
        g.fillRect(24, 48, 6, 16);
        g.fillRect(34, 48, 6, 16);
        g.generateTexture('sk_walk_0', 64, 64);
        g.destroy();

        g = this.make.graphics({ x: 0, y: 0, add: false });
        g.fillStyle(0xaaaaaa);
        g.fillRect(26, 17, 12, 12);
        g.fillRect(28, 29, 8, 20);
        g.fillRect(22, 46, 6, 14);
        g.fillRect(36, 50, 6, 14);
        g.generateTexture('sk_walk_1', 64, 64);
        g.destroy();
    }

    createAnims() {
        // Player Animations - 1024x1024, 4x4 grid, 256x256 per frame
        // Row 1 (0-3): Idle, Row 2 (4-7): Run, Row 3 (8-11): Roll, Row 4 (12-15): Attack
        this.anims.create({ key: 'player-idle', frames: this.anims.generateFrameNumbers('player_warrior', { start: 0, end: 3 }), frameRate: 6, repeat: -1 });
        this.anims.create({ key: 'player-run', frames: this.anims.generateFrameNumbers('player_warrior', { start: 4, end: 7 }), frameRate: 10, repeat: -1 });
        this.anims.create({ key: 'player-roll', frames: this.anims.generateFrameNumbers('player_warrior', { start: 8, end: 11 }), frameRate: 15, repeat: 0 });
        this.anims.create({ key: 'player-attack-light', frames: this.anims.generateFrameNumbers('player_warrior', { start: 12, end: 13 }), frameRate: 12, repeat: 0 });
        this.anims.create({ key: 'player-attack-heavy', frames: this.anims.generateFrameNumbers('player_warrior', { start: 14, end: 15 }), frameRate: 8, repeat: 0 });
        this.anims.create({ key: 'player-transform', frames: this.anims.generateFrameNumbers('player_warrior', { start: 12, end: 15 }), frameRate: 12, repeat: 0 });

        // Skeleton Anims
        this.anims.create({ key: 'skeleton-walk', frames: [{ key: 'sk_walk_0' }, { key: 'sk_walk_1' }], frameRate: 6, repeat: -1 });
        this.anims.create({ key: 'skeleton-attack', frames: [{ key: 'sk_walk_0' }], frameRate: 1, repeat: 0 });
        this.anims.create({ key: 'skeleton-death', frames: [{ key: 'sk_walk_0' }], frameRate: 1, repeat: 0 });
    }
}