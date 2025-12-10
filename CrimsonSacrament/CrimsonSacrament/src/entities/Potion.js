class Potion extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, x, y) {
        super(scene, x, y, null);

        // 使用红色方块代替图片
        // 由于没有贴图，我们创建一个 graphics texture 或者直接用 setVisible + Body
        // 但为了方便，我们可以在 GameScene 里生成一个 1x1 白点 texture，或者直接用 Graphics 绘制一个 texture。
        //这里假设我们用一个简单的颜色块。
        // 实际上 Phaser Sprite 需要 texture。我们可以用 'soul' 或者 'particle' 如果有的话。
        // 或者直接 create 时画一个。
        // 为了简单，我们只作为物理实体存在，利用 setBodySize 和 Rectangle 渲染。

        this.setTexture('soul'); // 暂时用 soul 的贴图，染成红色
        this.setTint(0xff0000);
        this.setScale(1.5);
    }

    spawn(x, y) {
        // 清理可能存在的旧 Tween，防止乱飞
        this.scene.tweens.killTweensOf(this);

        this.body.reset(x, y);
        this.setVelocity(0, 0); // 确保物理静止
        this.setActive(true);
        this.setVisible(true);
        this.body.enable = true;

        // 简单的浮动动画
        this.scene.tweens.add({
            targets: this,
            y: y - 5,
            duration: 1000,
            yoyo: true,
            repeat: -1
        });

        // 寿命
        this.scene.time.delayedCall(10000, () => {
            if (this.active) {
                this.setActive(false);
                this.setVisible(false);
                this.body.enable = false;
            }
        });
    }
}
