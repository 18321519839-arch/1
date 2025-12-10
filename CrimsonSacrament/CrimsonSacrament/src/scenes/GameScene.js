class GameScene extends Phaser.Scene {
    constructor() { super('GameScene'); }

    create() {
        const stats = this.cache.json.get('stats');

        // Infinite Map implementation: Fixed TileSprite
        this.bg = this.add.tileSprite(0, 0, 800, 600, 'bg_ground').setOrigin(0).setScrollFactor(0);

        // Remove bounds
        // this.physics.world.setBounds(0, 0, 1600, 1200);

        this.player = new Player(this, 800, 600, 'player_warrior', stats.player.warrior);

        const weaponStats = stats.player.warrior.weapon;
        this.currentStats = {
            damage: weaponStats.modes.light.damage,
            cooldown: weaponStats.modes.light.cooldown,
            speed: stats.player.warrior.baseSpeed,
            maxHp: stats.player.warrior.maxHealth,
            lifesteal: 0,
            berserkMode: false,
            parryMaster: false
        };
        this.player.stats.baseSpeed = this.currentStats.speed;
        this.player.currentHealth = this.currentStats.maxHp;

        this.weapon = new Weapon(this, this.player, weaponStats);

        this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
        // this.cameras.main.setBounds(0, 0, 1600, 1200);

        this.enemies = this.physics.add.group({
            classType: Enemy, runChildUpdate: true, maxSize: 200,
            createCallback: (e) => { e.scene = this; e.player = this.player; e.stats = stats.enemies.skeleton; }
        });
        this.shooters = this.physics.add.group({
            classType: EnemyShooter, runChildUpdate: true, maxSize: 50,
            createCallback: (e) => { e.scene = this; e.player = this.player; e.stats = stats.enemies.cultist; }
        });
        this.enemyBullets = this.physics.add.group({ classType: Projectile, runChildUpdate: true, maxSize: 100 });
        this.souls = this.physics.add.group({ classType: Soul, runChildUpdate: true, maxSize: 500 });
        this.damageTextPool = this.add.group({ classType: DamageText, maxSize: 100, runChildUpdate: false });

        this.level = 1;
        this.exp = 0;
        this.expToNextLevel = 10;
        this.isGamePaused = false;
        this.isGameOver = false;

        this.isGameOver = false;

        // 【动态难度】记录游戏开始时间
        this.gameStartTime = this.time.now;
        // 启动递归生成
        this.spawnEnemy();

        // --- 碰撞逻辑 ---
        this.physics.add.overlap(this.weapon.hitbox, this.enemies, this.handleWeaponHit, null, this);
        this.physics.add.overlap(this.weapon.hitbox, this.shooters, this.handleWeaponHit, null, this);
        // 【修正】添加 processCallback (倒数第二个参数)，如果玩家在翻滚，则忽略碰撞（返回false）
        this.physics.add.collider(this.player, this.enemies, this.handlePlayerHit, (player, enemy) => !player.isRolling, this);
        this.physics.add.collider(this.player, this.shooters, this.handlePlayerHit, (player, shooter) => !player.isRolling, this);
        this.physics.add.collider(this.enemies, this.enemies, this.handleEnemyCollide, null, this);
        this.physics.add.collider(this.shooters, this.shooters, this.handleEnemyCollide, null, this);
        this.physics.add.collider(this.enemies, this.shooters, this.handleEnemyCollide, null, this);
        this.physics.add.overlap(this.player, this.enemyBullets, this.handleBulletHit, null, this);
        // 【新增】血瓶组
        this.potions = this.physics.add.group({ classType: Potion, runChildUpdate: true, maxSize: 50 });
        this.physics.add.overlap(this.player, this.potions, this.handlePotionCollect, null, this);

        this.physics.add.overlap(this.player.kickHitbox, this.enemies, this.handleKickHit, null, this);
        this.physics.add.overlap(this.player.kickHitbox, this.shooters, this.handleKickHit, null, this);
        this.physics.add.overlap(this.player.kickHitbox, this.enemyBullets, this.handleKickParry, null, this);

        this.physics.add.overlap(this.enemyBullets, this.enemies, this.handleReflectedBulletHit, null, this);
        this.physics.add.overlap(this.enemyBullets, this.shooters, this.handleReflectedBulletHit, null, this);

        this.input.mouse.disableContextMenu();
        // Input variables for Charged Attack
        this.chargeTimer = 0;
        this.inputHandled = false;

        // 启动 UI 场景
        this.scene.launch('UIScene');

        // 监听 UI 事件
        this.events.on('select-upgrade', this.selectUpgrade, this);
        this.events.on('restart-game', this.restartGame, this);

        // 发送初始 UI 状态
        this.updateUI();
    }

    spawnEnemy() {
        if (this.isGamePaused || this.isGameOver) return;
        const distance = Phaser.Math.Between(600, 800);
        const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
        const x = this.player.x + Math.cos(angle) * distance;
        const y = this.player.y + Math.sin(angle) * distance;
        // Infinite map: removed bounds check
        // if (x < 0 || x > 1600 || y < 0 || y > 1200) return;

        if (Math.random() < 0.2) {
            const shooter = this.shooters.get();
            if (shooter) shooter.spawn(x, y);
        } else {
            const enemy = this.enemies.get();
            if (enemy) enemy.spawn(x, y);
        }

        // 【动态难度】递归调度下一次生成
        // 初始延迟 2000ms，每过 1 分钟减少 800ms，最低 300ms
        // 简单线性算法：Delay = Max(300, 2000 - elapsed * 0.03) -> 60s * 1000 * 0.03 = 1800. 2000-1800=200.
        // 所以大约 1 分钟后达到最快速度
        const elapsed = this.time.now - this.gameStartTime;
        const nextDelay = Phaser.Math.Clamp(2000 - (elapsed * 0.03), 300, 2000);

        this.spawnTimer = this.time.delayedCall(nextDelay, this.spawnEnemy, [], this);
    }

    fireEnemyBullet(x, y, targetX, targetY) {
        const bullet = this.enemyBullets.get();
        if (bullet) bullet.fire(x, y, targetX, targetY);
    }

    showDamage(x, y, amount, isCrit) {
        const text = this.damageTextPool.get();
        if (text) text.spawn(x, y, amount, isCrit);
    }

    handleEnemyCollide(enemyA, enemyB) {
        // 【修正】使用 state === 'STUN' 检查
        if (enemyA.isKnockedBack && enemyB.state !== 'STUN') {
            enemyB.stun(1000);
            const angle = Phaser.Math.Angle.Between(enemyA.x, enemyA.y, enemyB.x, enemyB.y);
            const vector = enemyA.scene.physics.velocityFromRotation(angle, 300);
            enemyB.applyKnockback(vector, 200);
            enemyA.scene.showDamage(enemyB.x, enemyB.y, "CRASH!", false);
        }
        if (enemyB.isKnockedBack && enemyA.state !== 'STUN') {
            enemyA.stun(1000);
            const angle = Phaser.Math.Angle.Between(enemyB.x, enemyB.y, enemyA.x, enemyA.y);
            const vector = enemyB.scene.physics.velocityFromRotation(angle, 300);
            enemyA.applyKnockback(vector, 200);
            enemyA.scene.showDamage(enemyA.x, enemyA.y, "CRASH!", false);
        }
    }

    handleKickHit(kickbox, enemy) {
        // 【修复】允许踢晕眩的敌人，只要它还活着
        if (!enemy.active) return;

        // 【新增】最多踢4个
        if (kickbox.scene.player.kickHitCount >= 4) return;

        const mouse = kickbox.scene.input.activePointer;
        const facingAngle = Phaser.Math.Angle.Between(kickbox.scene.player.x, kickbox.scene.player.y, mouse.worldX, mouse.worldY);

        const angleToEnemy = Phaser.Math.Angle.Between(kickbox.scene.player.x, kickbox.scene.player.y, enemy.x, enemy.y);

        let diff = angleToEnemy - facingAngle;
        while (diff < -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;

        const limit = Phaser.Math.DegToRad(105);
        if (Math.abs(diff) > limit) return;

        // 成功踢中，增加计数
        kickbox.scene.player.kickHitCount++;

        if (kickbox.scene.sound.get('sfx_kick')) {
            kickbox.scene.sound.play('sfx_kick', { volume: 1.0 });
        }

        if (enemy.state === 'WINDUP' || enemy.state === 'ATTACK') {
            enemy.stun(3000);
            const vector = kickbox.scene.physics.velocityFromRotation(facingAngle, 1000);
            enemy.applyKnockback(vector, 500);

            kickbox.scene.cameras.main.shake(150, 0.03);
            kickbox.scene.showDamage(enemy.x, enemy.y, "CRUSH!", true);
            kickbox.scene.player.currentStamina = kickbox.scene.player.stats.maxStamina;
        } else {
            enemy.takeDamage(0, null);
            const vector = kickbox.scene.physics.velocityFromRotation(facingAngle, 700);
            enemy.applyKnockback(vector, 400);
            kickbox.scene.showDamage(enemy.x, enemy.y, "KICK", false);
        }
    }

    handleKickParry(kickbox, bullet) {
        if (bullet.active && !bullet.isReflected) {
            bullet.reflect(kickbox.scene.player);
            kickbox.scene.sound.play('sfx_attack', { rate: 2.5, volume: 1.0 });
            kickbox.scene.cameras.main.shake(50, 0.01);
            kickbox.scene.showDamage(bullet.x, bullet.y, "DEFLECT!", true);
        }
    }

    handleReflectedBulletHit(bullet, enemy) {
        if (!bullet.isReflected || !bullet.active || !enemy.active) return;
        enemy.takeDamage(100, bullet);
        bullet.despawn();
        bullet.scene.showDamage(enemy.x, enemy.y, "100!", true);
        bullet.scene.sound.play('sfx_hit', { volume: 0.8 });
    }

    handleWeaponHit(hitbox, enemy) {
        if (this.weapon.isAttacking && enemy.active) {
            let damage = this.currentStats.damage;
            let isCrit = false;

            if (this.currentStats.berserkMode) {
                const missingHpPercent = 1 - (this.player.currentHealth / this.currentStats.maxHp);
                const bonusMultiplier = 1 + (missingHpPercent * 2);
                damage *= bonusMultiplier;
                if (missingHpPercent > 0.7) isCrit = true;
            }

            // 【修正】使用 state === 'STUN' 检查
            if (enemy.state === 'STUN') {
                damage *= 2;
                isCrit = true;
            }

            enemy.takeDamage(damage, this.player);
            this.showDamage(enemy.x, enemy.y, Math.floor(damage), isCrit);
            this.cameras.main.shake(50, 0.005);
            this.sound.play('sfx_hit', { volume: 0.3, rate: Phaser.Math.FloatBetween(0.9, 1.1) });

            if (this.currentStats.berserkMode) {
                const healAmount = damage * 0.5;
                const actualHeal = this.player.recoverRally(healAmount);
                if (actualHeal > 0) {
                    this.showDamage(this.player.x, this.player.y, "+" + Math.floor(actualHeal), false);
                }
            }
        }
    }

    handlePlayerHit(player, enemy) {
        if (this.isGameOver || !enemy.active) return;
        if (player.isInvulnerable) return;

        // 【核心修正】如果敌人处于晕眩状态，直接返回，不扣血！
        // 之前是 if (enemy.isStunned)，但那个属性没了，所以这里总是 false，导致 BUG
        if (enemy.state === 'STUN') return;

        const isDead = player.takeDamage(10, enemy);

        if (!player.isKicking) {
            this.showDamage(player.x, player.y, "-10");
            this.sound.play('sfx_hit', { volume: 0.5 });
        }

        if (isDead) this.triggerGameOver();
        this.updateUI(); // 发送血量更新事件
    }

    handleBulletHit(player, bullet) {
        if (!bullet.active) return;
        if (bullet.isReflected) return;

        bullet.despawn();
        const isDead = player.takeDamage(15, bullet);
        this.showDamage(player.x, player.y, "-15");
        this.sound.play('sfx_hit', { volume: 0.5 });
        if (isDead) this.triggerGameOver();
        this.updateUI();
    }

    dropSoul(x, y) {
        const soul = this.souls.get();
        if (soul) soul.spawn(x, y, 1);

        // 【新增】1/3 概率掉落血瓶
        if (Math.random() < 0.33) {
            const potion = this.potions.get();
            if (potion) potion.spawn(x, y);
        }
    }

    handlePotionCollect(player, potion) {
        if (!potion.active) return;
        potion.setVisible(false);
        potion.setActive(false);
        potion.body.enable = false;

        player.currentHealth += 15;
        if (player.currentHealth > player.stats.maxHealth) player.currentHealth = player.stats.maxHealth;

        this.showDamage(player.x, player.y, "+15 HP", false);
        this.sound.play('sfx_collect', { volume: 0.5 });
        this.updateUI();
    }

    gainSoul(amount) {
        if (this.isGameOver) return;
        this.exp += amount;
        this.sound.play('sfx_collect', { volume: 0.3 });
        this.updateUI();
        if (this.exp >= this.expToNextLevel) this.levelUp();
    }

    levelUp() {
        this.exp -= this.expToNextLevel;
        this.level++;
        this.expToNextLevel = Math.floor(this.expToNextLevel * 1.5);
        this.sound.play('sfx_levelup');

        // 暂停游戏逻辑
        this.isGamePaused = true;
        this.physics.pause();
        if (this.spawnTimer) this.spawnTimer.paused = true;
        this.player.setVelocity(0, 0);

        // 通知 UI 显示升级菜单
        this.events.emit('level-up');
    }

    selectUpgrade(type) {
        switch (type) {
            case 'berserk':
                this.currentStats.berserkMode = true;
                this.currentStats.lifesteal += 0.05;
                this.currentStats.damage += 15;
                break;
            case 'parry':
                this.currentStats.parryMaster = true;
                this.player.kickCooldown = 400;
                break;
            case 'stats':
                this.currentStats.damage += 10;
                // 使用新的 Weapon 方法升级伤害
                if (this.weapon.upgradeDamage) {
                    this.weapon.upgradeDamage(10, 'LIGHT');
                    this.weapon.upgradeDamage(15, 'HEAVY');
                }
                this.player.stats.maxHealth += 20;
                this.player.currentHealth += 20;
                break;
        }

        // 恢复游戏
        this.player.resetStates();
        this.physics.resume();
        if (this.spawnTimer) this.spawnTimer.paused = false;
        this.isGamePaused = false;
        this.updateUI();
    }

    triggerGameOver() {
        this.isGameOver = true;
        this.physics.pause();
        if (this.spawnTimer) this.spawnTimer.paused = true;
        this.cameras.main.shake(500, 0.01);
        this.sound.play('sfx_die', { volume: 0.6 });

        this.events.emit('game-over');
    }

    restartGame() {
        // 重启场景
        this.scene.restart();
    }

    updateUI() {
        if (!this.player) return;

        // 发送 UI 更新事件
        this.events.emit('update-hp', {
            current: this.player.currentHealth,
            max: this.currentStats.maxHp,
            rally: this.player.rallyHealth,
            stamina: this.player.currentStamina,
            maxStamina: this.player.stats.maxStamina
        });

        this.events.emit('update-exp', {
            level: this.level,
            exp: this.exp,
            next: this.expToNextLevel
        });
    }

    update(time, delta) {
        if (this.isGamePaused || this.isGameOver) return;

        // --- 攻击输入判定 (蓄力检测) ---
        const pointer = this.input.activePointer;

        if (pointer.leftButtonDown()) {
            this.chargeTimer += delta;

            // 阈值检查
            const tStats = this.weapon.stats.modes.transform;

            // 1. Light -> Heavy (Transform)
            if (this.weapon.mode === 'LIGHT' && this.chargeTimer > tStats.chargeTime && !this.inputHandled) {
                const attacked = this.weapon.performTransformAttack();
                if (attacked) {
                    this.sound.play('sfx_attack', { volume: 0.8, rate: 0.8 }); // 变形音效
                    this.inputHandled = true; // 标记已处理，释放时不再攻击
                }
            }
            // 2. Heavy -> Light (Quick Switch)
            else if (this.weapon.mode === 'HEAVY' && this.chargeTimer > (tStats.chargeTime / 2) && !this.inputHandled) {
                this.weapon.switchModeToLight();
                this.inputHandled = true;
            }
        }
        // 刚释放
        else if (this.chargeTimer > 0) {
            if (!this.inputHandled) {
                // 点击攻击 (Tap)
                const attacked = this.weapon.attack();
                if (attacked) {
                    // 音效根据模式稍微变调
                    const rate = this.weapon.mode === 'LIGHT' ? 1.0 : 0.7;
                    this.sound.play('sfx_attack', { volume: 0.5, rate: rate });
                }
            }
            // 重置
            this.chargeTimer = 0;
            this.inputHandled = false;
        }

        if (this.player) this.player.update(time, delta);
        if (this.weapon) this.weapon.update();
        if (this.player.updateKickHitbox) this.player.updateKickHitbox();
        // Infinite map: scroll texture
        if (this.bg) {
            this.bg.setTilePosition(this.cameras.main.scrollX, this.cameras.main.scrollY);
        }
        // updateUI 由事件驱动，不需要每帧调用，或者仅在需要平滑插值时调用
        this.updateUI();
    }
}

