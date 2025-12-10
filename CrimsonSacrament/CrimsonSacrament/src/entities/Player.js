class Player extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, x, y, texture, stats) {
        super(scene, x, y, texture);

        scene.add.existing(this);
        scene.physics.add.existing(this);

        this.stats = stats;
        this.currentHealth = stats.maxHealth;
        this.currentStamina = stats.maxStamina;

        this.rallyHealth = 0;
        this.rallyExpirationTime = 0;

        // --- 状态标记 ---
        this.isRunning = false;
        this.isRolling = false; // 【新增】翻滚状态
        this.isExhausted = false;
        this.isInvulnerable = false;
        this.isDead = false;

        // 踢击相关
        this.isKicking = false;
        this.lastKickTime = 0;
        this.kickCooldown = 800;
        this.kickHitCount = 0; // 踢击命中计数

        // 翻滚相关
        this.lastRollTime = 0;
        this.rollCooldown = 600; // 翻滚冷却

        // 判定框
        this.kickHitbox = scene.physics.add.sprite(x, y, null);
        this.kickHitbox.setVisible(false);
        this.kickHitbox.setSize(250, 250);
        this.kickHitbox.setDebugBodyColor(0x0000ff);
        this.kickHitbox.body.enable = false;

        // this.setCollideWorldBounds(true); // Infinite map: removed bounds

        // 缩放角色以匹配怪物大小 (256px -> ~64px = 0.25)
        this.setScale(0.25);
        this.body.setSize(this.width * 0.6, this.height * 0.8);
        this.body.setOffset(this.width * 0.2, this.height * 0.1);

        this.cursors = scene.input.keyboard.createCursorKeys();
        this.keys = scene.input.keyboard.addKeys({
            w: Phaser.Input.Keyboard.KeyCodes.W,
            a: Phaser.Input.Keyboard.KeyCodes.A,
            s: Phaser.Input.Keyboard.KeyCodes.S,
            d: Phaser.Input.Keyboard.KeyCodes.D,
            shift: Phaser.Input.Keyboard.KeyCodes.SHIFT,
            space: Phaser.Input.Keyboard.KeyCodes.SPACE // 【新增】空格键
        });
    }

    resetStates() {
        this.isRunning = false;
        this.isRolling = false;
        this.clearTint();
        this.play('player-idle', true);
    }

    update(time, delta) {
        if (this.isDead) return;

        // 虚血衰减
        if (this.rallyHealth > 0 && time > this.rallyExpirationTime) {
            this.rallyHealth -= delta * 0.1;
            if (this.rallyHealth < 0) this.rallyHealth = 0;
        }

        // --- 输入判定 ---

        // 1. 翻滚 (最高优先级移动)
        if (Phaser.Input.Keyboard.JustDown(this.keys.space) && !this.isRolling && !this.isKicking && !this.isExhausted) {
            if (this.currentStamina >= 25) {
                this.roll(time);
                return; // 翻滚期间不处理其他移动
            }
        }

        // 如果正在翻滚，锁定移动逻辑
        if (this.isRolling) {
            this.updateKickHitbox(); // 判定框还是要跟随
            return;
        }

        // 2. 踢击
        const pointer = this.scene.input.activePointer;
        if (pointer.rightButtonDown() && !this.isKicking && !this.isExhausted && this.currentStamina > 20) {
            this.kick(time);
        }

        // 3. 普通移动
        const speed = this.getSpeed();
        const vector = new Phaser.Math.Vector2(0, 0);

        if (this.keys.a.isDown || this.cursors.left.isDown) vector.x = -1;
        else if (this.keys.d.isDown || this.cursors.right.isDown) vector.x = 1;
        if (this.keys.w.isDown || this.cursors.up.isDown) vector.y = -1;
        else if (this.keys.s.isDown || this.cursors.down.isDown) vector.y = 1;

        vector.normalize();
        this.setVelocity(vector.x * speed, vector.y * speed);

        // --- 动画状态机 ---
        if (this.isRolling) {
            this.play('player-roll', true);
        } else if (this.isKicking) {
            // Kick animation not defined yet, maybe use attack-heavy or specific frame
            this.play('player-attack-heavy', true);
        } else if (vector.length() > 0) {
            this.play(this.isRunning ? 'player-run' : 'player-run', true); // Use walk/run differentiation if available
            this.setFlipX(vector.x < 0);
        } else {
            // Only play idle if not performing other actions (like attack animation handled by Weapon/Scene?)
            // Actually player sprite usually plays attack. But currently Weapon.js handles the sword sprite separately.
            // We should sync Player sprite attack anim with Weapon. 
            // For now, let's play idle if nothing else.
            // But we need to check if an "attack" one-shot is playing.
            if (this.anims.currentAnim && this.anims.currentAnim.key.startsWith('player-attack') && this.anims.isPlaying) {
                // Do nothing, let attack finish
            } else if (this.anims.currentAnim && this.anims.currentAnim.key === 'player-transform' && this.anims.isPlaying) {
                // let transform finish
            } else {
                this.play('player-idle', true);
            }
        }

        this.handleStamina(vector.length() > 0, delta);
        this.updateKickHitbox();
    }

    updateKickHitbox() {
        this.kickHitbox.setPosition(this.x, this.y);
        this.kickHitbox.body.x = this.body.center.x - 125;
        this.kickHitbox.body.y = this.body.center.y - 125;
    }

    // 【新增】翻滚逻辑
    roll(time) {
        if (time < this.lastRollTime + this.rollCooldown) return;

        this.isRolling = true;
        this.isInvulnerable = true; // 无敌帧开启！
        this.lastRollTime = time;
        this.currentStamina -= 25; // 瞬间消耗耐力

        // 视觉反馈：变青色半透明，模拟残影
        this.setTint(0x00ffff);
        this.setAlpha(0.6);

        // 播放翻滚动画
        this.play('player-roll', true);

        // 确定翻滚方向：如果有移动输入，朝输入方向滚；否则朝鼠标方向滚
        let rollVector = new Phaser.Math.Vector2(0, 0);
        if (this.keys.a.isDown || this.cursors.left.isDown) rollVector.x = -1;
        else if (this.keys.d.isDown || this.cursors.right.isDown) rollVector.x = 1;
        if (this.keys.w.isDown || this.cursors.up.isDown) rollVector.y = -1;
        else if (this.keys.s.isDown || this.cursors.down.isDown) rollVector.y = 1;

        if (rollVector.length() === 0) {
            // 原地不动时按空格，向鼠标方向翻滚
            const mouse = this.scene.input.activePointer;
            const angle = Phaser.Math.Angle.Between(this.x, this.y, mouse.worldX, mouse.worldY);
            this.scene.physics.velocityFromRotation(angle, 500, this.body.velocity);
        } else {
            rollVector.normalize();
            this.setVelocity(rollVector.x * 500, rollVector.y * 500); // 500速度冲刺
        }

        // 翻滚持续 300ms
        this.scene.time.delayedCall(300, () => {
            this.isRolling = false;
            this.isInvulnerable = false; // 无敌帧结束
            this.clearTint();
            this.setAlpha(1);
            this.setVelocity(0, 0); // 稍微停顿一下增加手感
        });

        // 播放个音效 (如果有的话，暂时用挥舞声代替)
        this.scene.sound.play('sfx_attack', { rate: 1.5, volume: 0.3 });
    }

    kick(time) {
        if (time < this.lastKickTime + this.kickCooldown) return;

        this.isKicking = true;
        this.lastKickTime = time;
        this.currentStamina -= 20;

        this.kickHitbox.body.enable = true;
        this.kickHitCount = 0; // 重置命中计数

        const mouse = this.scene.input.activePointer;
        const angle = Phaser.Math.Angle.Between(this.x, this.y, mouse.worldX, mouse.worldY);

        this.scene.physics.velocityFromRotation(angle, 400, this.body.velocity);

        this.scene.time.delayedCall(250, () => {
            this.isKicking = false;
            this.kickHitbox.body.enable = false;
            this.setVelocity(0, 0);
        });

        this.scene.sound.play('sfx_kick', { volume: 1.0 });
    }

    getSpeed() {
        if (this.isKicking || this.isRolling) return 0; // 动作期间不接受普通移动

        if (this.keys.shift.isDown && this.currentStamina > 0 && !this.isExhausted) {
            this.isRunning = true;
            return this.stats.runSpeed;
        }
        this.isRunning = false;

        if (this.isExhausted) return this.stats.baseSpeed * 0.6;
        return this.stats.baseSpeed;
    }

    handleStamina(isMoving, delta) {
        let drain = 0;
        let regen = this.stats.staminaRegen;

        if (isMoving) {
            if (this.isRunning) drain = this.stats.staminaDrain * 1.5;
            else drain = 0;
        }

        // 动作期间不回耐
        if (this.isKicking || this.isRolling) regen = 0;

        if (drain > 0) {
            this.currentStamina -= drain;
            if (this.currentStamina <= 0) {
                this.currentStamina = 0;
                this.isExhausted = true;
                this.isRunning = false;
            }
        } else if (this.currentStamina < this.stats.maxStamina) {
            this.currentStamina += regen;
            if (this.isExhausted && this.currentStamina > this.stats.maxStamina * 0.2) {
                this.isExhausted = false;
            }
        }
    }

    takeDamage(amount, source) {
        if (this.isInvulnerable || this.isDead) return false;
        const time = this.scene.time.now;

        if (this.scene.currentStats.berserkMode) {
            amount *= 2;
            this.scene.showDamage(this.x, this.y - 40, "VULNERABLE!", true);
        }

        this.currentHealth -= amount;

        if (this.scene.currentStats.berserkMode) {
            this.rallyHealth += amount;
            if (this.currentHealth + this.rallyHealth > this.stats.maxHealth) {
                this.rallyHealth = this.stats.maxHealth - this.currentHealth;
            }
            this.rallyExpirationTime = time + 3000;
        }

        this.isInvulnerable = true;
        this.setTint(0xff0000);

        this.scene.time.delayedCall(500, () => {
            // 如果正在翻滚，不要清除翻滚的颜色
            if (!this.isRolling) {
                this.isInvulnerable = false;
                this.clearTint();
            }
        });

        if (this.currentHealth <= 0) {
            this.currentHealth = 0;
            this.rallyHealth = 0;
            this.die();
            return true;
        }
        return false;
    }

    recoverRally(amount) {
        if (this.rallyHealth <= 0) return 0;
        const heal = Math.min(amount, this.rallyHealth);
        this.currentHealth += heal;
        this.rallyHealth -= heal;
        if (this.currentHealth > this.stats.maxHealth) {
            this.currentHealth = this.stats.maxHealth;
        }
        return heal;
    }

    die() {
        this.isDead = true;
        this.setTint(0x555555);
        this.setVelocity(0, 0);
    }
}