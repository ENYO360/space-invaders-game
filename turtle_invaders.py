import random
import turtle

WIDTH, HEIGHT = 600, 700
PLAYER_Y = -300
PLAYER_STEP = 20
EDGE = 270
ROWS, COLS = 4, 8
STEP, DROP = 10, 20
FRAME_MS = 16
ROW_COLORS = ["red", "orange", "yellow", "cyan"]

screen = turtle.Screen()
screen.setup(WIDTH, HEIGHT)
screen.title("Space Invaders")
screen.register_shape(
    "alien",
    ((-12, 0), (-8, 8), (8, 8), (12, 0), (12, -6), (8, -10),
     (4, -6), (-4, -6), (-8, -10), (-12, -6)),
)


def make(shape, color, wid=1, length=1, heading=0, x=0, y=0):
    t = turtle.Turtle()
    t.speed(0)
    t.penup()
    t.shape(shape)
    t.color(color)
    t.shapesize(stretch_wid=wid, stretch_len=length)
    t.setheading(heading)
    t.goto(x, y)
    return t


def remove(t):
    t.hideturtle()
    t.goto(2000, 2000)


def touching(a, b, dx, dy):
    return abs(a.xcor() - b.xcor()) < dx and abs(a.ycor() - b.ycor()) < dy


class Game:
    def __init__(self):
        self.score, self.lives, self.level = 0, 3, 1
        self.over = False
        self.frame = 0
        self.direction = 1
        self.aliens, self.blocks, self.enemy_bullets = [], [], []
        self.bullet = None

        self.hud = turtle.Turtle(visible=False)
        self.hud.penup()
        self.hud.color("white")
        self.banner = turtle.Turtle(visible=False)
        self.banner.penup()
        self.banner.color("white")

        self.player = make("triangle", "lime", 1, 1.5, 90, 0, PLAYER_Y)
        self.build_wave()
        self.build_barriers()
        self.draw_hud()
        self.bind_keys()
        self.tick()

    # ---------- setup ----------
    def build_wave(self):
        for r in range(ROWS):
            for c in range(COLS):
                x, y = -210 + c * 60, 240 - r * 45
                self.aliens.append(make("alien", ROW_COLORS[r], 1, 1, 0, x, y))
        self.direction = 1

    def build_barriers(self):
        for b in self.blocks:
            remove(b)
        self.blocks = []
        for cx in (-210, -70, 70, 210):
            for r in range(3):
                for c in range(6):
                    if r == 2 and c in (2, 3):  # carve a notch
                        continue
                    x = cx - 25 + c * 10
                    y = -210 + r * 10
                    self.blocks.append(make("square", "lime", 0.5, 0.5, 0, x, y))

    def bind_keys(self):
        screen.listen()
        screen.onkeypress(self.move_left, "Left")
        screen.onkeypress(self.move_right, "Right")
        screen.onkeypress(self.fire, "space")

    # ---------- player ----------
    def move_left(self):
        if not self.over:
            self.player.setx(max(-EDGE, self.player.xcor() - PLAYER_STEP))

    def move_right(self):
        if not self.over:
            self.player.setx(min(EDGE, self.player.xcor() + PLAYER_STEP))

    def fire(self):
        if self.over or self.bullet is not None:
            return
        self.bullet = make("square", "white", 0.2, 0.8, 90,
                           self.player.xcor(), PLAYER_Y + 20)

    # ---------- per-frame logic ----------
    def tick(self):
        if self.over:
            return
        self.frame += 1
        self.update_player_bullet()
        self.update_enemy_bullets()
        if self.frame % self.alien_interval() == 0:
            self.move_aliens()
            self.check_alien_contact()
        self.maybe_enemy_fire()
        if not self.aliens and not self.over:
            self.next_wave()
        screen.update()
        if not self.over:
            screen.ontimer(self.tick, FRAME_MS)

    def alien_interval(self):
        # Fewer aliens and higher levels = faster march
        ratio = len(self.aliens) / (ROWS * COLS)
        return max(2, int(30 * ratio * (0.9 ** (self.level - 1))))

    def move_aliens(self):
        if not self.aliens:
            return
        xs = [a.xcor() for a in self.aliens]
        hit_right = self.direction > 0 and max(xs) + STEP + 13 > EDGE + 20
        hit_left = self.direction < 0 and min(xs) - STEP - 13 < -EDGE - 20
        if hit_right or hit_left:
            for a in self.aliens:
                a.sety(a.ycor() - DROP)
            self.direction *= -1
        else:
            for a in self.aliens:
                a.setx(a.xcor() + STEP * self.direction)

    def check_alien_contact(self):
        for a in list(self.aliens):
            for b in list(self.blocks):
                if touching(a, b, 18, 14):
                    remove(b)
                    self.blocks.remove(b)
            if touching(a, self.player, 25, 20) or a.ycor() < PLAYER_Y + 25:
                self.end_game()
                return

    def update_player_bullet(self):
        b = self.bullet
        if b is None:
            return
        b.sety(b.ycor() + 14)
        if b.ycor() > 330:
            remove(b)
            self.bullet = None
            return
        for a in list(self.aliens):
            if touching(b, a, 15, 14):
                row = round((240 - a.ycor()) / 45) % ROWS
                self.score += 10 * (ROWS - min(row, ROWS - 1))
                remove(a)
                self.aliens.remove(a)
                remove(b)
                self.bullet = None
                self.draw_hud()
                return
        for blk in list(self.blocks):
            if touching(b, blk, 8, 10):
                remove(blk)
                self.blocks.remove(blk)
                remove(b)
                self.bullet = None
                return

    def maybe_enemy_fire(self):
        if (self.aliens and len(self.enemy_bullets) < 3
                and random.random() < 0.012 + 0.002 * self.level):
            shooter = random.choice(self.aliens)
            self.enemy_bullets.append(
                make("square", "red", 0.2, 0.8, 270, shooter.xcor(), shooter.ycor() - 12))

    def update_enemy_bullets(self):
        for b in list(self.enemy_bullets):
            b.sety(b.ycor() - (7 + self.level))
            gone = b.ycor() < -330
            if not gone:
                for blk in list(self.blocks):
                    if touching(b, blk, 8, 10):
                        remove(blk)
                        self.blocks.remove(blk)
                        gone = True
                        break
            if not gone and touching(b, self.player, 18, 14):
                self.lives -= 1
                gone = True
                self.draw_hud()
                if self.lives <= 0:
                    self.end_game()
            if gone:
                remove(b)
                self.enemy_bullets.remove(b)

    # ---------- flow ----------
    def next_wave(self):
        self.level += 1
        self.score += 100
        for b in self.enemy_bullets:
            remove(b)
        self.enemy_bullets = []
        self.build_wave()
        self.build_barriers()
        self.draw_hud()

    def draw_hud(self):
        self.hud.clear()
        self.hud.goto(-280, 310)
        self.hud.write(f"Score: {self.score}   Lives: {self.lives}   Level: {self.level}",
                       font=("Courier", 16, "bold"))

    def end_game(self):
        self.over = True
        self.banner.goto(0, 20)
        self.banner.write("GAME OVER", align="center", font=("Courier", 36, "bold"))
        self.banner.goto(0, -20)
        self.banner.write(f"Final score: {self.score}  -  press R to restart",
                          align="center", font=("Courier", 14, "normal"))
        screen.onkeypress(restart, "r")
        screen.update()


def start():
    screen.clear()
    screen.bgcolor("black")
    screen.tracer(0)
    Game()


def restart():
    screen.onkeypress(None, "r")
    screen.ontimer(start, 10)


if __name__ == "__main__":
    start()
    screen.mainloop()
