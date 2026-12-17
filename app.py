import os
from threading import Lock

from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# In-memory leaderboard (resets on redeploy/restart; use a database to persist).
_scores = []
_lock = Lock()
MAX_SCORES = 10


@app.get("/")
def index():
    return render_template("index.html")


@app.get("/health")
def health():
    return jsonify(status="ok")


@app.get("/api/scores")
def get_scores():
    with _lock:
        return jsonify(_scores)


@app.post("/api/scores")
def add_score():
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "Anon")).strip()[:12] or "Anon"
    try:
        score = int(data.get("score", 0))
    except (TypeError, ValueError):
        return jsonify(error="invalid score"), 400
    if not 0 <= score <= 100000:
        return jsonify(error="score out of range"), 400
    with _lock:
        _scores.append({"name": name, "score": score})
        _scores.sort(key=lambda s: -s["score"])
        del _scores[MAX_SCORES:]
        return jsonify(_scores), 201


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)), debug=True)
