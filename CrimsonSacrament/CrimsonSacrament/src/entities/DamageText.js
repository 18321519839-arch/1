class DamageText extends Phaser.GameObjects.Text {
    constructor(scene) {
        // 初始创建一个隐藏的文本
        super(scene, 0, 0, '', { 
            fontSize: '24px', 
            fontFamily: 'monospace',
            fontStyle: 'bold',
            stroke: '#000000', 
            strokeThickness: 4 
        });
        
        scene.add.existing(this);
    }

    // 显示伤害
    // x, y: 敌人位置
    // amount: 伤害数值
    // isCrit: 是否暴击 (我们假设超过 20 点伤害算暴击，或者你以后加暴击逻辑)
    spawn(x, y, amount, isCrit) {
        this.setActive(true);
        this.setVisible(true);
        this.setPosition(x, y - 20); // 在头顶出现
        this.setText(Math.floor(amount).toString());
        this.setAlpha(1);
        this.setScale(1);

        // 颜色设置
        if (isCrit) {
            this.setColor('#ff0000'); // 红色
            this.setFontSize('32px'); // 大字
        } else {
            this.setColor('#ffffff'); // 白色
            this.setFontSize('24px'); // 小字
        }

        // 飘字动画：向上飘 + 变透明
        this.scene.tweens.add({
            targets: this,
            y: y - 80,      // 向上飘 60 像素
            alpha: 0,       // 慢慢消失
            scale: isCrit ? 1.5 : 1, // 稍微变大
            duration: 800,  // 持续 0.8 秒
            ease: 'Power1',
            onComplete: () => {
                this.returnToPool();
            }
        });
    }

    returnToPool() {
        this.setActive(false);
        this.setVisible(false);
    }
}