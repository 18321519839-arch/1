class EnemyShooter extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, x, y, texture, stats, player) {
        // 固定使用 'enemy_cultist' 贴图
        super(scene, x, y, 'enemy_cultist');
        
        this.scene = scene;
        this.player = player;
        this.stats = stats;
        
        this.lastShotTime = 0;
        this.isStunned = false;
        this.isKnockedBack = false; // 【新增】击退状态
    }

    spawn(x, y) {
        this.body.reset(x, y);
        this.setActive(true);
        this.setVisible(true);
        this.enableBody();
        this.hp = this.stats.hp;
        this.isDead = false;
        this.isStunned = false;
        this.isKnockedBack = false;
        
        this.clearTint();
        this.alpha = 1;
        this.setDrag(500); // 【新增】增加阻力，让击退有滑行感
    }

    // 【新增】核心击退逻辑
    applyKnockback(velocity, duration) {
        if (this.isDead || !this.active) return;

        this.isKnockedBack = true;
        this.setVelocity(velocity.x, velocity.y); // 应用物理速度
        
        // 在 duration 时间内，禁止 AI 干预移动
        this.scene.time.delayedCall(duration, () => {
            if (this.active && !this.isDead) {
                this.isKnockedBack = false;
                this.setVelocity(0, 0); // 停下
            }
        });
    }

    stun(duration) {
        if (this.isDead || !this.active) return;
        this.isStunned = true;
        this.setVelocity(0, 0);
        this.setTint(0x8888ff);
        this.scene.time.delayedCall(duration, () => {
            if (this.active && !this.isDead) {
                this.isStunned = false;
                this.clearTint();
            }
        });
    }

    update(time, delta) {
        if (!this.active || this.isDead || !this.player) return;

        // 【关键】如果晕眩 或 正在被击退，禁止 AI 移动
        if (this.isStunned || this.isKnockedBack) return;

        const dist = Phaser.Math.Distance.Between(this.x, this.y, this.player.x, this.player.y);

        if (dist > this.stats.attackRange) {
            this.scene.physics.moveToObject(this, this.player, this.stats.speed);
        } else {
            this.setVelocity(0, 0);
            this.tryShoot(time);
        }
    }

    tryShoot(time) {
        if (time > this.lastShotTime + this.stats.attackRate) {
            this.lastShotTime = time;
            if (this.scene.fireEnemyBullet) {
                this.scene.fireEnemyBullet(this.x, this.y, this.player.x, this.player.y);
            }
        }
    }

    takeDamage(damage, knockbackSource) {
        if (!this.active || this.isDead) return;
        this.hp -= damage;
        this.setTint(0xff0000);
        this.scene.time.delayedCall(100, () => {
            if (!this.isStunned) this.clearTint();
            else this.setTint(0x8888ff);
        });

        // 普通受伤也使用 applyKnockback (如果是被武器打中)
        if (knockbackSource && !this.isStunned && !this.isKnockedBack) {
            const angle = Phaser.Math.Angle.Between(knockbackSource.x, knockbackSource.y, this.x, this.y);
            const vector = this.scene.physics.velocityFromRotation(angle, 100);
            this.applyKnockback(vector, 150); // 轻微击退
        }

        if (this.hp <= 0) this.die();
    }

    die() {
        this.isDead = true;
        
        // 【修改】移除了死亡音效播放
        
        if (this.scene.dropSoul) this.scene.dropSoul(this.x, this.y);
        
        this.scene.tweens.add({
            targets: this, alpha: 0, scale: 0.1, duration: 200,
            onComplete: () => {
                this.setActive(false); this.setVisible(false); this.disableBody(true, true);
                this.alpha = 1; this.setScale(1);
            }
        });
    }
}