import { useState } from "react";
import "./index.css";

function App() {
    const [message, setMessage] = useState("");

    const actions = [
        "Debug Code",
        "Explain Code",
        "Generate Code",
        "Optimize Code",
        "Convert Code",
        "Learn Programming",
    ];

    return (
        <div className="app">

            {/* Sidebar */}
            <aside className="sidebar">

                <div className="logo">
                    <div className="logoIcon">&lt;/&gt;</div>
                    <span>Coder<span className="purple">Pro</span></span>
                </div>

                <button className="newChat">
                    ＋ New Chat
                </button>

                <div className="menu">

                    <div className="menuItem active">
                        <span>◈</span>
                        Chat
                    </div>

                    <div className="menuItem">
                        <span>▣</span>
                        Projects
                    </div>

                    <div className="menuItem">
                        <span>⚡</span>
                        Developer Tools
                    </div>

                </div>

                <div className="recentTitle">
                    RECENT CHATS
                </div>

                <div className="recent">
                    <div>● &nbsp; Fix Python error</div>
                    <div>● &nbsp; React portfolio</div>
                    <div>● &nbsp; Java project help</div>
                </div>

                <div className="sidebarBottom">

                    <div className="menuItem">
                        <span>⚙</span>
                        Settings
                    </div>

                    <div className="profile">
                        <div className="avatar">R</div>

                        <div>
                            <strong>Rajesh</strong>
                            <small>Free Plan</small>
                        </div>
                    </div>

                </div>

            </aside>


            {/* Main */}
            <main className="main">

                <header className="topbar">

                    <div className="mobileLogo">
                        &lt;/&gt; CoderPro
                    </div>

                    <div className="topRight">

                        <button className="upgrade">
                            Upgrade
                        </button>

                        <button className="settings">
                            ◐
                        </button>

                    </div>

                </header>


                {/* Hero */}
                <section className="hero">

                    <div className="badge">
                        <span></span>
                        AI Coding Assistant
                    </div>

                    <h1>
                        Build smarter.
                        <br />
                        <span>Code faster.</span>
                    </h1>

                    <p className="subtitle">
                        Your AI coding partner for writing, debugging,
                        explaining and improving code.
                    </p>


                    {/* Chat */}
                    <div className="chatBox">

                        <textarea
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            placeholder="What are you building today?"
                        />

                        <div className="chatBottom">

                            <div className="attach">
                                <button>＋</button>
                                <button>📎</button>
                                <span>Attach files</span>
                            </div>

                            <button
                                className="send"
                                onClick={async () => {
                                    if (!message.trim()) return;

                                    try {
                                        const response = await fetch(
                                            "https://coderpro-api.onrender.com/api/chat",
                                            {
                                                method: "POST",
                                                headers: {
                                                    "Content-Type": "application/json",
                                                },
                                                body: JSON.stringify({
                                                    message: message,
                                                }),
                                            }
                                        );

                                        const data = await response.json();

                                        if (data.reply) {
                                            alert(data.reply);
                                        } else {
                                            alert(data.error || "Something went wrong.");
                                        }
                                    } catch (error) {
                                        console.error(error);
                                        alert("Could not connect to CoderPro backend.");
                                    }
                                }}
                            >
                                ↑
                            </button>
                             

                        </div>

                    </div>


                    {/* Actions */}
                    <div className="quickTitle">
                        Quick actions
                    </div>

                    <div className="actions">

                        {actions.map((action) => (

                            <button
                                key={action}
                                onClick={() => setMessage(action)}
                            >
                                {action}
                            </button>

                        ))}

                    </div>

                </section>


                {/* Features */}
                <section className="features">

                    <div className="feature">
                        <div className="featureIcon">⌘</div>

                        <h3>Generate Code</h3>

                        <p>
                            Turn your ideas into clean,
                            production-ready code.
                        </p>
                    </div>


                    <div className="feature">
                        <div className="featureIcon">⚡</div>

                        <h3>Debug Faster</h3>

                        <p>
                            Find errors and understand
                            exactly how to fix them.
                        </p>
                    </div>


                    <div className="feature">
                        <div className="featureIcon">{ }</div>

                        <h3>Learn & Explain</h3>

                        <p>
                            Understand difficult code
                            with simple explanations.
                        </p>
                    </div>

                </section>


                <footer>
                    CoderPro © 2026 · Built for developers
                </footer>

            </main>

        </div>
    );
}

export default App;