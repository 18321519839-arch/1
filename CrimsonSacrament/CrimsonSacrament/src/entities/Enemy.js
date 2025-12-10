class Enemy extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, x, y, texture, stats, player) {
        // Map generic texture key to our generated frames
        const initialKey = texture === 'enemy_skeleton' ? 'sk_walk_0' : texture;
        super(scene, x, y, initialKey);
        this.scene = scene;
        this.player = player;
        this.stats = stats;

        // 立即播放动画
        if (texture === 'enemy_skeleton') {
            this.play('skeleton-walk');
        }

        this.state = 'CHASE';
        this.stateTimer = 0;
        this.isKnockedBack = false;
    }

    spawn(x, y) {
        this.body.reset(x, y);
        this.setActive(true);
        this.setVisible(true);
        this.enableBody();
        this.hp = this.stats.hp;
        this.isDead = false;

        this.state = 'CHASE';
        if (this.texture.key === 'enemy_skeleton') {
            this.play('skeleton-walk');
        }
        this.isKnockedBack = false;
        this.clearTint();
        this.alpha = 1;
        this.setScale(Phaser.Math.FloatBetween(0.9, 1.1));
        this.setDrag(200); // 【修改】阻力减小 (500 -> 200)，让它飞得更远！
    }

    // 【核心】击退逻辑
    applyKnockback(velocity, duration) {
        if (this.isDead || !this.active) return;

        this.isKnockedBack = true;

        // 强制覆盖当前速度，并且覆盖 stun 的静止效果
        this.body.velocity.x = velocity.x;
        this.body.velocity.y = velocity.y;

        this.scene.time.delayedCall(duration, () => {
            if (this.active) {
                this.isKnockedBack = false;
                // 击退结束后，如果还在晕，就停下；如果没晕，继续追
                if (this.state === 'STUN') this.setVelocity(0, 0);
            }
        });
    }

    stun(duration) {
        if (this.isDead || !this.active) return;
        this.state = 'STUN';
        this.setTint(0x8888ff);
        this.scene.tweens.add({ targets: this, x: this.x + 5, duration: 50, yoyo: true, repeat: 5 });

        // 【关键】眩晕不再强制设速为0，以免打断击退飞行的过程
        // 只有当没有被击退时，才原地定住
        if (!this.isKnockedBack) {
            this.setVelocity(0, 0);
        }

        this.scene.time.delayedCall(duration, () => {
            if (this.active && !this.isDead) {
                this.state = 'CHASE';
                this.clearTint();
                if (this.texture.key === 'enemy_skeleton') this.play('skeleton-walk', true);
            }
        });
    }

    die() {
        if (this.isDead) return;
        this.isDead = true;
        if (this.scene.dropSoul) this.scene.dropSoul(this.x, this.y);
        this.scene.tweens.add({
            targets: this, alpha: 0, scale: 0.1, duration: 200,
            onComplete: () => {
                this.setActive(false); this.setVisible(false); this.disableBody(true, true);
                this.alpha = 1; this.setScale(1);
            }
        });
    }

    update(time, delta) {
        if (!this.active || this.isDead || !this.player) return;

        // 如果正在被击退，物理引擎接管，AI 闭嘴
        if (this.isKnockedBack) return;

        const dist = Phaser.Math.Distance.Between(this.x, this.y, this.player.x, this.player.y);

        switch (this.state) {
            case 'CHASE':
                this.scene.physics.moveToObject(this, this.player, this.stats.speed);
                if (this.texture.key === 'enemy_skeleton') {
                    this.play('skeleton-walk', true);
                    this.setFlipX(this.player.x < this.x);
                }
                if (dist < 150) this.startWindup(time);
                break;
            case 'WINDUP':
                this.setVelocity(0, 0);
                if (time > this.stateTimer) this.startAttack(time);
                break;
            case 'ATTACK':
                this.scene.physics.moveToObject(this, this.player, this.stats.speed * 3);
                if (time > this.stateTimer) {
                    this.state = 'CHASE';
                    this.clearTint();
                }
                break;
            case 'STUN':
                this.setVelocity(0, 0);
                break;
        }
    }

    startWindup(time) {
        this.state = 'WINDUP';
        this.stateTimer = time + 1500;
        this.setTint(0xffaa00);
    }

    startAttack(time) {
        this.state = 'ATTACK';
        this.stateTimer = time + 500;
        this.setTint(0xff0000);
    }

    takeDamage(damage, knockbackSource) {
        if (!this.active || this.isDead) return;
        this.hp -= damage;

        if (this.state === 'CHASE') {
            this.setTint(0xff0000);
            this.scene.time.delayedCall(100, () => this.clearTint());
        }

        // 普通受伤也给一点点击退
        if (knockbackSource && this.state !== 'STUN' && !this.isKnockedBack) {
            const angle = Phaser.Math.Angle.Between(knockbackSource.x, knockbackSource.y, this.x, this.y);
            const vector = this.scene.physics.velocityFromRotation(angle, 150);
            this.applyKnockback(vector, 100);
        }

        if (this.hp <= 0) this.die();
    }
}