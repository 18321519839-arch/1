class Weapon {
    constructor(scene, player, weaponStats) {
        this.scene = scene;
        this.player = player;
        // weaponStats now contains { modes: { light: ..., heavy: ..., transform: ... } }
        this.stats = weaponStats;

        this.mode = 'LIGHT'; // 'LIGHT' or 'HEAVY'
        this.currentStats = this.stats.modes.light;

        this.lastAttackTime = 0;
        this.isAttacking = false;

        // Visuals
        this.hitbox = this.scene.add.rectangle(0, 0, 40, 40, 0xffffff, 0);
        this.scene.physics.add.existing(this.hitbox);
        this.hitbox.body.enable = false;

        // Sword Sprite (attached to player)
        this.sprite = this.scene.add.sprite(player.x, player.y, 'weapon_sword');
        this.sprite.setOrigin(0, 0.5);
        this.sprite.setVisible(false);
        this.sprite.setTint(this.currentStats.color);
    }

    update() {
        if (!this.player) return;

        // Stick to player
        this.sprite.setPosition(this.player.x, this.player.y);

        // Update Hitbox position based on mouse (if attacking, it might be locked, but for now simple follow)
        // Actually hitbox should only be active during attack
    }

    // Regular attack (Light or Heavy)
    attack() {
        const time = this.scene.time.now;
        if (time < this.lastAttackTime + this.currentStats.cooldown) return false;

        this.isAttacking = true;
        this.lastAttackTime = time;

        const mouse = this.scene.input.activePointer;
        const angle = Phaser.Math.Angle.Between(this.player.x, this.player.y, mouse.worldX, mouse.worldY);

        // Visuals
        this.sprite.setVisible(true);
        this.sprite.setRotation(angle);
        this.sprite.setTint(this.currentStats.color);

        // Trigger Player Animation
        const animKey = this.mode === 'HEAVY' ? 'player-attack-heavy' : 'player-attack-light';
        // Force play even if playing
        this.player.play(animKey, true);

        // Flip player based on mouse direction for better look
        this.player.setFlipX(mouse.worldX < this.player.x);

        // Hitbox
        // Adjust hitbox size based on range/width
        const range = this.currentStats.range;
        this.hitbox.width = range;
        this.hitbox.height = range;
        this.hitbox.body.setSize(range, range);

        // Position hitbox in front of player
        const offset = range / 2 + 20;
        this.hitbox.setPosition(
            this.player.x + Math.cos(angle) * offset,
            this.player.y + Math.sin(angle) * offset
        );

        this.hitbox.body.enable = true;

        // Animation Tween
        const duration = this.mode === 'LIGHT' ? 150 : 300;

        this.scene.tweens.add({
            targets: this.sprite,
            angle: this.sprite.angle + (this.player.flipX ? -60 : 60), // Swipe
            duration: duration,
            yoyo: true,
            onComplete: () => {
                this.sprite.setVisible(false);
                this.hitbox.body.enable = false;
                this.isAttacking = false;
            }
        });

        return true;
    }

    // Transform Attack: Light -> Heavy (AOE Spin)
    performTransformAttack() {
        const time = this.scene.time.now;
        if (time < this.lastAttackTime + this.currentStats.cooldown) return false;

        this.isAttacking = true;
        this.lastAttackTime = time + 500; // Extra penalty

        // Switch to Heavy Mode Stats for calculations
        // But use Transform stats for this specific attack
        const tStats = this.stats.modes.transform;

        // Visuals: Spin
        this.sprite.setVisible(true);
        this.sprite.setTint(0xff0000); // Red for Heavy/Transform
        this.sprite.setScale(1.5); // Bigger

        this.player.play('player-transform', true);

        // AOE Hitbox (Circle)
        // We use a temporary circle body for this
        const aoeHitbox = this.scene.add.circle(this.player.x, this.player.y, tStats.radius, 0xff0000, 0.3);
        this.scene.physics.add.existing(aoeHitbox);
        aoeHitbox.body.setCircle(tStats.radius);

        // Manual overlap check for AOE since it's a one-off
        this.scene.physics.overlap(aoeHitbox, this.scene.enemies, (box, enemy) => {
            if (enemy.active) {
                // Apply Transform Damage
                const damage = tStats.damage; // Or calculate based on stats
                const isDead = enemy.takeDamage(damage);

                // Knockback away from player
                const angle = Phaser.Math.Angle.Between(this.player.x, this.player.y, enemy.x, enemy.y);
                enemy.body.setVelocity(
                    Math.cos(angle) * tStats.knockback,
                    Math.sin(angle) * tStats.knockback
                );

                this.scene.showDamage(enemy.x, enemy.y, damage.toString(), false);
                if (isDead) {
                    this.scene.dropSoul(enemy.x, enemy.y);
                    this.scene.gainExp(10);
                }
            }
        });

        // 360 Spin Tween
        this.scene.tweens.add({
            targets: this.sprite,
            angle: this.sprite.angle + 360,
            duration: 400,
            onComplete: () => {
                this.sprite.setVisible(false);
                this.sprite.setScale(1);
                this.isAttacking = false;
                aoeHitbox.destroy();

                // Switch State
                this.mode = 'HEAVY';
                this.currentStats = this.stats.modes.heavy;
                this.scene.sound.play('sfx_attack', { rate: 0.5 }); // Heavy sound

                // Notify user/UI?
                this.scene.showDamage(this.player.x, this.player.y - 60, "HEAVY MODE", true);
            }
        });

        return true;
    }

    // Quick Switch: Heavy -> Light
    switchModeToLight() {
        this.mode = 'LIGHT';
        this.currentStats = this.stats.modes.light;
        this.scene.showDamage(this.player.x, this.player.y - 60, "LIGHT MODE", true);
        this.scene.sound.play('sfx_attack', { rate: 2.0 }); // High pitch
    }

    // Helper to upgrade damage
    upgradeDamage(amount) {
        if (this.stats.modes) {
            this.stats.modes.light.damage += amount;
            this.stats.modes.heavy.damage += amount * 2; // Scale heavy more? Or same? Let's say heavy scales more.
            this.stats.modes.transform.damage += amount * 2;
        } else {
            // Fallback for old stats structure just in case
            this.stats.damage += amount;
        }
    }
}