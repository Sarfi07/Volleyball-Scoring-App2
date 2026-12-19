
 // Socket-compatible transport for the existing graphics and scorer.
window.io = function () {
  const handlers = {};

  
const sock = {
  connected: false,

  on(e, f) {
    (handlers[e] ??= []).push(f);
    return this;
  },

  emit(e, v, ack) {
    queue = queue
      .then(() => send(e, v, ack))
      .catch((err) => {
        if (typeof ack !== "function") { if(window.feedback) feedback.notice(err.message,"error"); else console.error(err); }

        if (typeof ack === "function") {
          ack(false, err.message);
        }
      });

    return this;
  },

  timeout(ms) {
    return {
      emit(e, v, ack) {
        let completed = false;

        const finish = (err, response) => {
          if (completed) return;

          completed = true;
          clearTimeout(timer);

          if (typeof ack === "function") {
            ack(err, response);
          }
        };

        const timer = setTimeout(() => {
          finish(new Error("Operation timed out"));
        }, ms);

        sock.emit(e, v, (success, message) => {
          if (success === false) {
            finish(new Error(message || "Operation failed"));
          } else {
            finish(null, success);
          }
        });

        return sock;
      },
    };
  },
};


  let db;
  let id;
  let version = -1;
  let queue = Promise.resolve();
  let channel;

  const fire = (e, v) =>
    (handlers[e] || []).forEach((f) => f(v));

  function accept(row) {
    if (row && row.version >= version) {
      version = row.version;

      fire(
        "state",
        row.state.timeout &&
          row.state.timeout.end <= Date.now()
          ? { ...row.state, timeout: null }
          : row.state
      );
    }
  }

  function status(ok) {
    if (sock.connected !== ok) {
      sock.connected = ok;
      fire(ok ? "connect" : "disconnect");
    }
  }

  async function refresh() {
    try {
      const { data, error } = await db
        .from("matches")
        .select("id,state,version")
        .eq("id", id)
        .single();

      if (error) throw error;

      accept(data);
      status(true);
    } catch {
      status(false);
    }
  }

  async function upload(v) {
    if (
      typeof v !== "string" ||
      !v.startsWith("data:image/png;base64,")
    ) {
      return v;
    }

    const {
      data: { user },
    } = await db.auth.getUser();

    if (!user) throw Error("Sign in first");

    const path =
      user.id + "/" + crypto.randomUUID() + ".png";

    const blob = await (await fetch(v)).blob();

    const { error } = await db.storage
      .from("logos")
      .upload(path, blob, {
        contentType: "image/png",
      });

    if (error) throw error;

    return db.storage
      .from("logos")
      .getPublicUrl(path).data.publicUrl;
  }

  async function request(event, value) {
    const {
      data: { session },
    } = await db.auth.getSession();

    if (!session) throw Error("Sign in first");

    const r = await fetch("/api/action", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + session.access_token,
      },
      body: JSON.stringify({
        id,
        event,
        value,
        version,
      }),
    });

    if (!r.ok) {
      await refresh();

      throw Error(
        (await r.json().catch(() => ({}))).error ||
          "Action rejected: " + r.status
      );
    }

    return r.json();
  }

  async function send(e, v, ack) {
    if (!sock.connected) {
      throw Error("Disconnected; no action queued");
    }

    if (["config", "logos", "reset"].includes(e)) {
      v = { ...v };

      for (const k of ["la", "lb", "brand", "ad"]) {
        if (k in v) v[k] = await upload(v[k]);
      }

      if (v.sponsors) {
        v.sponsors = await Promise.all(
          v.sponsors.map(upload)
        );
      }
    }

    accept(await request(e, v));

    if (typeof ack === "function") ack(true);
  }

  async function boot() {
    const c = await (
      await fetch("/api/config")
    ).json();

    db = supabase.createClient(c.url, c.key);

    id = new URLSearchParams(location.search).get(
      "match"
    );

    const overlay =
      location.pathname.includes("overlay");

    if (!overlay) {
      const panel = document.createElement("section");

      panel.style.display = "block";

      panel.innerHTML = `
        <details id="cloudAccount" open>
          <summary style="cursor:pointer;font-weight:600">
            Cloud account
            <span
              id="cloudStatus"
              aria-live="polite"
            ></span>
          </summary>

          <div id="cloudControls">
            <input
              id="email"
              type="email"
              placeholder="Email"
            />

            <input
              id="password"
              type="password"
              placeholder="Password"
            />

            <button id="login">Sign in</button>
            <button id="signup">Register</button>
            <button id="logout">Sign out</button>
            <button id="create">Create match</button>
            <button id="invite">Assign role</button>

            <p id="account"></p>
          </div>
        </details>
      `;

      document.body.prepend(panel);

      const $ = (x) => document.getElementById(x);

      // Authentication controls
      for (const [button, method] of [
        ["login", "signInWithPassword"],
        ["signup", "signUp"],
      ]) {
        $(button).onclick = () => feedback.run($(button), method === "signUp" ? "Registering…" : "Signing in…", async () => {
          const {error}=await db.auth[method]({email:$("email").value,password:$("password").value});
          if(error)throw error;
        }, method === "signUp" ? "Registration submitted. Check your confirmation email if required." : "Signed in successfully.");
      }
      $("logout").onclick = () => feedback.run($("logout"),"Signing out…",async()=>{const {error}=await db.auth.signOut();if(error)throw error;},"Signed out.");

      // Automatically collapse the cloud account panel
      // when the user signs in.
      let signedIn;

      db.auth.onAuthStateChange((_, s) => {
        const active = !!s;

        $("account").textContent = s
          ? "User ID: " + s.user.id
          : "Not signed in";

        $("cloudStatus").textContent = active
          ? " · Signed in"
          : " · Not signed in";

        // Collapse on login and expand on logout.
        if (active !== signedIn) {
          $("cloudAccount").open = !active;
          signedIn = active;
        }

        // Hide authentication inputs when signed in.
        for (const key of [
          "email",
          "password",
          "login",
          "signup",
        ]) {
          $(key).hidden = active;
        }

        // Show account management controls.
        for (const key of [
          "logout",
          "create",
          "invite",
        ]) {
          $(key).hidden = !active;
        }

        // Clear password after successful authentication.
        if (active) {
          $("password").value = "";
        }
      });

      // Create a new match.
      $("create").onclick = () => feedback.run($("create"),"Creating match…",async()=>{const r=await request("create");location.href="/?match="+encodeURIComponent(r.id);});
      $("invite").onclick = () => {const user=prompt("Registered user UUID");if(!user)return;const role=prompt("scorer, graphics or viewer");if(!role)return;feedback.run($("invite"),"Assigning role…",()=>request("invite",{user,role}),"Role assigned.");};

      // Configure the match-specific overlay.
      if (id) {
        document.querySelector(
          'a[href="/overlay.html"]'
        ).href =
          "/overlay.html?match=" +
          encodeURIComponent(id);

        document.querySelector("iframe").src =
          "/overlay.html?match=" +
          encodeURIComponent(id);
      }
    }

    if (!id) { const el=document.getElementById("connection"); if(el)el.textContent="Create or select a match"; return; }

    await refresh();

    // Supabase Realtime subscription.
    channel = db
      .channel("match-" + id)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "matches",
          filter: "id=eq." + id,
        },
        () => refresh()
      )
      .subscribe();

    // Polling fallback.
    setInterval(refresh, 2000);
  }

  setTimeout(
    () =>
      boot().catch((e) => {
        console.error(e);
        status(false);
      }),
    0
  );

  return sock;
};
