import os
import re
from datetime import timedelta

from flask import (
    Flask,
    render_template,
    abort,
    request,
    redirect,
    url_for,
    session,
    flash,
    Response,
)

app = Flask(__name__)
app.secret_key = "change-this-in-production"
app.permanent_session_lifetime = timedelta(days=7)


# Helper: slugify movie titles
def slugify(title: str) -> str:
    return title.lower().replace(" ", "-")


# Movie object builder
def M(title, image_rel, description, year=None, duration=None, trailer=None, lang=None):
    return {
        "title": title,
        "slug": slugify(title),
        "image": (image_rel or "").strip(),
        "description": description or "",
        "year": year,
        "duration": duration,
        "trailer_mp4": (trailer or "").strip(),
        "lang": lang,
    }


# ---------------------------------------------------------------------
# UPDATED MOVIE & TV SHOW LIST  (Matrix removed, 3 Idiots removed)
# ---------------------------------------------------------------------
movies_list = [
    # Movies
    M(
        "Inception",
        "posters/inception.jpg",
        "A thief enters dreams to plant ideas in people's minds.",
        2010,
        "2h 28m",
        "https://www.youtube.com/watch?v=YoHD9XEInc0",
        "English",
    ),
    M(
        "Interstellar",
        "posters/interstellar.jpg",
        "Explorers travel through a wormhole to save humanity.",
        2014,
        "2h 49m",
        "https://www.youtube.com/watch?v=zSWdZVtXT7E",
        "English",
    ),
    M(
        "Avatar",
        "posters/avatar.jpg",
        "A Marine becomes part of the Na'vi culture on Pandora.",
        2009,
        "2h 42m",
        "https://www.youtube.com/watch?v=5PSNL1qE6VY",
        "English",
    ),
    M(
        "John Wick",
        "posters/john-wick.jpg",
        "A retired hitman seeks vengeance for his beloved dog.",
        2014,
        "1h 41m",
        "https://www.youtube.com/watch?v=C0BMx-qxsP4",
        "English",
    ),
    M(
        "RRR",
        "posters/rrr.jpg",
        "Two revolutionaries fight for independence.",
        2022,
        "3h 7m",
        "https://www.youtube.com/watch?v=f_vbAtFSEc0",
        "Hindi",
    ),
    M(
        "Kantara",
        "posters/kantara.jpg",
        "A conflict between villagers and the government deepens.",
        2022,
        "2h 30m",
        "https://www.youtube.com/watch?v=8mrVmf239GU",
        "Kannada",
    ),
    M(
        "KGF Chapter 1",
        "posters/kgf1.jpg",
        "Rocky rises from poverty and battles powerful forces.",
        2018,
        "2h 35m",
        "https://www.youtube.com/watch?v=GpMoLL_80Jk",
        "Kannada",
    ),
    M(
        "KGF Chapter 2",
        "posters/kgf2.jpg",
        "Rocky’s rule in Kolar Gold Fields faces new threats.",
        2022,
        "2h 48m",
        "https://www.youtube.com/watch?v=sb0xPBfoKJo",
        "Kannada",
    ),
    M(
        "Dangal",
        "posters/dangal.jpg",
        "A father trains his daughters to become wrestling champions.",
        2016,
        "2h 49m",
        "https://www.youtube.com/watch?v=x_7YlGv9u1g",
        "Hindi",
    ),
    M(
        "Pathaan",
        "posters/pathaan.jpg",
        "An Indian spy returns from exile for a critical mission.",
        2023,
        "2h 26m",
        "https://www.youtube.com/watch?v=sgJHrsXcKak",
        "Hindi",
    ),

    # TV Shows
    M(
        "Money Heist",
        "posters/money-heist.jpg",
        "A mastermind leads heists with a team of skilled criminals.",
        2017,
        "TV Series",
        "https://www.youtube.com/watch?v=fvCdLmxnkj0",
        "Spanish",
    ),
    M(
        "Stranger Things",
        "posters/stranger-things.jpg",
        "Kids uncover supernatural forces in their small town.",
        2016,
        "TV Series",
        "https://www.youtube.com/watch?v=b9EkMc79ZSU",
        "English",
    ),
    M(
        "Wednesday",
        "posters/wednesday.jpg",
        "Wednesday Addams investigates supernatural mysteries.",
        2022,
        "TV Series",
        "https://www.youtube.com/watch?v=Di310WS8zLk",
        "English",
    ),
    M(
        "Naruto",
        "posters/naruto.jpg",
        "A young ninja dreams of becoming the strongest Hokage.",
        2002,
        "TV Series",
        "https://www.youtube.com/watch?v=-G9BqkgZXRA",
        "Japanese",
    ),
    M(
        "Alice in Borderland",
        "posters/alice-borderland.jpg",
        "Gamers trapped in a parallel Tokyo must win deadly games.",
        2020,
        "TV Series",
        "https://www.youtube.com/watch?v=49_44FFKZ1M",
        "Japanese",
    ),
    M(
        "All of Us Are Dead",
        "posters/all-of-us-are-dead.jpg",
        "Students fight zombies trapped inside their high school.",
        2022,
        "TV Series",
        "https://www.youtube.com/watch?v=IN5TD4VRcSM",
        "Korean",
    ),
]


# Index by slug
movies_data = {m["slug"]: m for m in movies_list}


# Categories updated
categories = [
    {"name": "English", "movies": [m["slug"] for m in movies_list if m["lang"] == "English"]},
    {"name": "Hindi", "movies": [m["slug"] for m in movies_list if m["lang"] == "Hindi"]},
    {"name": "Kannada", "movies": [m["slug"] for m in movies_list if m["lang"] == "Kannada"]},
    {"name": "Japanese", "movies": [m["slug"] for m in movies_list if m["lang"] == "Japanese"]},
    {"name": "Korean", "movies": [m["slug"] for m in movies_list if m["lang"] == "Korean"]},
    {
        "name": "Netflix Originals",
        "movies": [
            slugify("Money Heist"),
            slugify("Stranger Things"),
            slugify("Wednesday"),
            slugify("Alice in Borderland"),
            slugify("All of Us Are Dead"),
        ],
    },
    {
        "name": "Trending Now",
        "movies": [m["slug"] for m in movies_list][:10],
    },
]


# Simple in-memory user store
users = {}


# ---------------------------------------------------------------------
# ROUTES
# ---------------------------------------------------------------------
@app.route("/")
def index():
    if "user" not in session:
        return redirect(url_for("login"))

    return render_template("index.html",
                           categories=categories,
                           movies_data=movies_data,
                           user=session.get("user"))


@app.route("/movie/<slug>")
def movie_detail(slug):
    movie = movies_data.get(slug)
    if not movie:
        abort(404)

    return render_template("movie_detail.html",
                           movie=movie,
                           categories=categories,
                           movies_data=movies_data,
                           user=session.get("user"))


@app.route("/watch/<slug>")
def watch(slug):
    movie = movies_data.get(slug)
    if not movie:
        abort(404)
    return render_template("watch.html", movie=movie, user=session.get("user"))


# PLANS PAGE
@app.route("/plans")
def plans():
    return render_template("plans.html", user=session.get("user"))


# Streaming handler for local .mp4
def parse_range_header(range_header, file_size):
    m = re.search(r"bytes=(\d+)-(\d*)", range_header or "")
    if not m:
        return 0, file_size - 1
    start = int(m.group(1))
    end = int(m.group(2)) if m.group(2) else file_size - 1
    return start, min(end, file_size - 1)


@app.route("/stream/<slug>")
def stream(slug):
    movie = movies_data.get(slug)
    if not movie:
        abort(404)

    rel = movie.get("trailer_mp4")
    if not rel:
        abort(404)

    if rel.startswith("http"):
        abort(400)  # handled externally

    full_path = os.path.join(app.root_path, "static", rel.replace("\\", "/"))
    if not os.path.exists(full_path):
        abort(404)

    size = os.path.getsize(full_path)
    range_header = request.headers.get("Range")

    if range_header:
        start, end = parse_range_header(range_header, size)
        length = end - start + 1
        with open(full_path, "rb") as f:
            f.seek(start)
            data = f.read(length)
        resp = Response(data, 206, mimetype="video/mp4", direct_passthrough=True)
        resp.headers.add("Content-Range", f"bytes {start}-{end}/{size}")
        resp.headers.add("Accept-Ranges", "bytes")
        resp.headers.add("Content-Length", str(length))
        return resp

    with open(full_path, "rb") as f:
        data = f.read()

    resp = Response(data, 200, mimetype="video/mp4")
    resp.headers.add("Content-Length", str(size))
    resp.headers.add("Accept-Ranges", "bytes")
    return resp


# LOGIN
@app.route("/login", methods=["GET", "POST"])
def login():
    if "user" in session:
        return redirect(url_for("index"))

    if request.method == "POST":
        email = request.form.get("email").lower().strip()
        password = request.form.get("password")
        remember = request.form.get("remember")

        user = users.get(email)
        if user and user["password"] == password:
            session.permanent = bool(remember)
            session["user"] = email
            return redirect(url_for("index"))

        flash("Invalid credentials", "error")

    return render_template("login.html")


# REGISTER
@app.route("/register", methods=["GET", "POST"])
def register():
    if "user" in session:
        return redirect(url_for("index"))

    if request.method == "POST":
        email = request.form.get("email").lower().strip()
        password = request.form.get("password")

        if email in users:
            flash("User already exists", "error")
        elif not email or not password:
            flash("Email and password required", "error")
        else:
            users[email] = {"password": password}
            session["user"] = email
            return redirect(url_for("index"))

    return render_template("register.html")


@app.route("/logout")
def logout():
    session.pop("user", None)
    return redirect(url_for("login"))


if __name__ == "__main__":
    app.run(debug=True)
