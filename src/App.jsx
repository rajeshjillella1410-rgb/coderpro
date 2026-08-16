import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import "./index.css";

function App() {
    const [session, setSession] = useState(null);
    const [authLoading, setAuthLoading] = useState(true);

    const [message, setMessage] = useState("");
    const [conversationId, setConversationId] = useState(null);

    const [conversations, setConversations] = useState([]);
    const [chatMessages, setChatMessages] = useState([]);

    const [sending, setSending] = useState(false);
    const [loadingChats, setLoadingChats] = useState(false);

    /*
     * ==========================================
     * AUTHENTICATION
     * ==========================================
     */

    useEffect(() => {
        supabase.auth.getSession().then(({ data }) => {
            setSession(data.session);
            setAuthLoading(false);
        });

        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((_event, session) => {
            setSession(session);
        });

        return () => subscription.unsubscribe();
    }, []);


    /*
     * ==========================================
     * LOAD CONVERSATIONS AFTER LOGIN
     * ==========================================
     */

    useEffect(() => {
        if (session) {
            loadConversations();
        } else {
            setConversations([]);
            setChatMessages([]);
            setConversationId(null);
        }
    }, [session]);


    /*
     * ==========================================
     * LOAD USER'S CONVERSATIONS
     * ==========================================
     */

    const loadConversations = async () => {
        if (!session) return;

        setLoadingChats(true);

        const { data, error } = await supabase
            .from("conversations")
            .select("*")
            .eq("user_id", session.user.id)
            .order("updated_at", { ascending: false });

        if (error) {
            console.error("Error loading conversations:", error);
        } else {
            setConversations(data || []);
        }

        setLoadingChats(false);
    };


    /*
     * ==========================================
     * LOAD MESSAGES FOR A CONVERSATION
     * ==========================================
     */

    const loadConversation = async (id) => {
        if (!session) return;

        const { data, error } = await supabase
            .from("messages")
            .select("*")
            .eq("conversation_id", id)
            .eq("user_id", session.user.id)
            .order("created_at", { ascending: true });

        if (error) {
            console.error("Error loading messages:", error);
            return;
        }

        setConversationId(id);
        setChatMessages(data || []);
        setMessage("");
    };


    /*
     * ==========================================
     * NEW CHAT
     * ==========================================
     */

    const handleNewChat = () => {
        setConversationId(null);
        setChatMessages([]);
        setMessage("");
    };


    /*
     * ==========================================
     * LOGOUT
     * ==========================================
     */

    const handleLogout = async () => {
        await supabase.auth.signOut();
    };


    /*
     * ==========================================
     * SEND MESSAGE
     * ==========================================
     */

    const sendMessage = async () => {
        const trimmedMessage = message.trim();

        if (!trimmedMessage || !session || sending) {
            return;
        }

        setSending(true);

        let activeConversationId = conversationId;

        try {

            /*
             * ----------------------------------
             * 1. CREATE CONVERSATION
             * ----------------------------------
             */

            if (!activeConversationId) {

                const title =
                    trimmedMessage.length > 50
                        ? trimmedMessage.substring(0, 50) + "..."
                        : trimmedMessage;

                const { data: conversation, error } =
                    await supabase
                        .from("conversations")
                        .insert({
                            user_id: session.user.id,
                            title: title,
                        })
                        .select()
                        .single();

                if (error) {
                    console.error(
                        "Conversation creation error:",
                        error
                    );

                    alert(
                        "Could not create conversation: " +
                        error.message
                    );

                    setSending(false);
                    return;
                }

                activeConversationId = conversation.id;

                setConversationId(conversation.id);
            }


            /*
             * ----------------------------------
             * 2. SAVE USER MESSAGE
             * ----------------------------------
             */

            const { data: savedUserMessage, error: userMessageError } =
                await supabase
                    .from("messages")
                    .insert({
                        conversation_id: activeConversationId,
                        user_id: session.user.id,
                        role: "user",
                        content: trimmedMessage,
                    })
                    .select()
                    .single();

            if (userMessageError) {

                console.error(
                    "User message save error:",
                    userMessageError
                );

                alert(
                    "Could not save your message: " +
                    userMessageError.message
                );

                setSending(false);
                return;
            }


            /*
             * ----------------------------------
             * SHOW USER MESSAGE IMMEDIATELY
             * ----------------------------------
             */

            setChatMessages((previous) => [
                ...previous,
                savedUserMessage,
            ]);

            setMessage("");


            /*
             * ----------------------------------
             * 3. SEND TO RENDER BACKEND
             * ----------------------------------
             */

            const response = await fetch
                ("https://coderpro-api.onrender.com/api/chat", {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json",
                    },

                    body: JSON.stringify({
                        message: trimmedMessage,
                    }),
                }
            );


            /*
             * ----------------------------------
             * CHECK BACKEND RESPONSE
             * ----------------------------------
             */

            if (!response.ok) {
                throw new Error(
                    `Backend returned ${response.status}`
                );
            }


            const data = await response.json();


            if (!data.reply) {
                throw new Error(
                    data.error || "No response from AI."
                );
            }


            /*
             * ----------------------------------
             * 4. SAVE AI RESPONSE
             * ----------------------------------
             */

            const { data: savedAssistantMessage, error: assistantError } =
                await supabase
                    .from("messages")
                    .insert({
                        conversation_id: activeConversationId,
                        user_id: session.user.id,
                        role: "assistant",
                        content: data.reply,
                    })
                    .select()
                    .single();


            if (assistantError) {

                console.error(
                    "Assistant message save error:",
                    assistantError
                );

                alert(
                    "AI replied, but the response could not be saved."
                );

                setSending(false);
                return;
            }


            /*
             * ----------------------------------
             * SHOW AI RESPONSE
             * ----------------------------------
             */

            setChatMessages((previous) => [
                ...previous,
                savedAssistantMessage,
            ]);


            /*
             * ----------------------------------
             * 5. UPDATE CONVERSATION TIME
             * ----------------------------------
             */

            await supabase
                .from("conversations")
                .update({
                    updated_at: new Date().toISOString(),
                })
                .eq("id", activeConversationId)
                .eq("user_id", session.user.id);


            /*
             * ----------------------------------
             * 6. REFRESH RECENT CHATS
             * ----------------------------------
             */

            await loadConversations();

        } catch (error) {

            console.error("Chat error:", error);

            alert(
                "Could not connect to CoderPro backend."
            );

        } finally {

            setSending(false);
        }
    };


    /*
     * ==========================================
     * ENTER KEY TO SEND
     * ==========================================
     */

    const handleKeyDown = (e) => {

        if (
            e.key === "Enter" &&
            !e.shiftKey
        ) {
            e.preventDefault();
            sendMessage();
        }
    };


    /*
     * ==========================================
     * AUTH LOADING
     * ==========================================
     */

    if (authLoading) {
        return (
            <div className="auth-loading">
                Loading CoderPro...
            </div>
        );
    }


    /*
     * ==========================================
     * LOGIN SCREEN
     * ==========================================
     */

    if (!session) {
        return <AuthScreen />;
    }


    /*
     * ==========================================
     * QUICK ACTIONS
     * ==========================================
     */

    const actions = [
        "Debug Code",
        "Explain Code",
        "Generate Code",
        "Convert Code",
        "Learn Programming",
    ];


    /*
     * ==========================================
     * MAIN UI
     * ==========================================
     */

    return (
        <div className="app">

            {/* =================================
                SIDEBAR
            ================================= */}

            <aside className="sidebar">

                {/* LOGO */}

                <div className="logo">

                    <div className="logoIcon">
                        &lt;/&gt;
                    </div>

                    <span>
                        Coder<span className="purple">Pro</span>
                    </span>

                </div>


                {/* NEW CHAT */}

                <button
                    className="newChat"
                    onClick={handleNewChat}
                >
                    ＋ New Chat
                </button>


                {/* MENU */}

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


                {/* RECENT CHATS */}

                <div className="recentTitle">
                    RECENT CHATS
                </div>


                <div className="recent">

                    {loadingChats ? (

                        <div>
                            Loading chats...
                        </div>

                    ) : conversations.length === 0 ? (

                        <div>
                            No chats yet
                        </div>

                    ) : (

                        conversations.map((conversation) => (

                            <div
                                key={conversation.id}
                                onClick={() =>
                                    loadConversation(
                                        conversation.id
                                    )
                                }
                                style={{
                                    cursor: "pointer",
                                }}
                            >
                                ● &nbsp;
                                {conversation.title ||
                                    "New Chat"}
                            </div>

                        ))

                    )}

                </div>


                {/* SIDEBAR BOTTOM */}

                <div className="sidebarBottom">

                    <div className="menuItem">
                        <span>⚙</span>
                        Settings
                    </div>


                    {/* PROFILE */}

                    <div className="profile">

                        <div className="avatar">

                            {session.user.email
                                ?.charAt(0)
                                .toUpperCase()}

                        </div>


                        <div>

                            <strong>
                                {session.user.email}
                            </strong>

                            <small>
                                Free Plan
                            </small>

                        </div>

                    </div>


                    {/* LOGOUT */}

                    <button
                        className="logoutButton"
                        onClick={handleLogout}
                    >
                        Logout
                    </button>

                </div>

            </aside>


            {/* =================================
                MAIN
            ================================= */}

            <main className="main">


                {/* TOPBAR */}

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


                {/* =================================
                    HERO
                ================================= */}

                <section className="hero">


                    <div className="badge">

                        <span></span>

                        AI Coding Assistant

                    </div>


                    <h1>

                        Build smarter.

                        <br />

                        <span>
                            Code faster.
                        </span>

                    </h1>


                    <p className="subtitle">

                        Your AI coding partner for writing,
                        debugging, explaining and improving code.

                    </p>


                    {/* =================================
                        CHAT HISTORY DISPLAY
                    ================================= */}

                    {chatMessages.length > 0 && (

                        <div className="chatMessages">

                            {chatMessages.map((chat) => (

                                <div
                                    key={chat.id}
                                    className={
                                        chat.role === "user"
                                            ? "chatMessage userMessage"
                                            : "chatMessage assistantMessage"
                                    }
                                >

                                    <div className="messageRole">

                                        {chat.role === "user"
                                            ? "You"
                                            : "CoderPro"}

                                    </div>


                                    <div className="messageContent">

                                        {chat.content}

                                    </div>

                                </div>

                            ))}


                            {sending && (

                                <div className="chatMessage assistantMessage">

                                    <div className="messageRole">
                                        CoderPro
                                    </div>

                                    <div className="messageContent">
                                        Thinking...
                                    </div>

                                </div>

                            )}

                        </div>

                    )}


                    {/* =================================
                        CHAT BOX
                    ================================= */}

                    <div className="chatBox">


                        <textarea
                            value={message}
                            onChange={(e) =>
                                setMessage(
                                    e.target.value
                                )
                            }
                            onKeyDown={handleKeyDown}
                            placeholder="What are you building today?"
                            disabled={sending}
                        />


                        <div className="chatBottom">


                            <div className="attach">

                                <button>
                                    ＋
                                </button>

                                <button>
                                    📎
                                </button>

                                <span>
                                    Attach files
                                </span>

                            </div>


                            <button
                                className="send"
                                onClick={sendMessage}
                                disabled={sending}
                            >
                                {sending ? "..." : "↑"}
                            </button>


                        </div>

                    </div>


                    {/* =================================
                        QUICK ACTIONS
                    ================================= */}

                    <div className="quickTitle">
                        Quick actions
                    </div>


                    <div className="actions">

                        {actions.map((action) => (

                            <button
                                key={action}
                                onClick={() =>
                                    setMessage(action)
                                }
                            >
                                {action}
                            </button>

                        ))}

                    </div>


                </section>


                {/* =================================
                    FEATURES
                ================================= */}

                <section className="features">


                    <div className="feature">

                        <div className="featureIcon">
                            ⌘
                        </div>

                        <h3>
                            Generate Code
                        </h3>

                        <p>
                            Turn your ideas into clean,
                            production-ready code.
                        </p>

                    </div>


                    <div className="feature">

                        <div className="featureIcon">
                            ⚡
                        </div>

                        <h3>
                            Debug Faster
                        </h3>

                        <p>
                            Find errors and understand
                            exactly how to fix them.
                        </p>

                    </div>


                    <div className="feature">

                        <div className="featureIcon">
                            {"{}"}
                        </div>

                        <h3>
                            Learn & Explain
                        </h3>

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


/*
 * ==========================================
 * LOGIN / SIGN UP
 * ==========================================
 */

function AuthScreen() {

    const [isSignup, setIsSignup] =
        useState(false);

    const [email, setEmail] =
        useState("");

    const [password, setPassword] =
        useState("");

    const [loading, setLoading] =
        useState(false);

    const [error, setError] =
        useState("");

    const [message, setMessage] =
        useState("");


    const handleAuth = async (e) => {

        e.preventDefault();

        setLoading(true);

        setError("");

        setMessage("");


        try {

            if (isSignup) {

                const { error } =
                    await supabase.auth.signUp({
                        email,
                        password,
                    });


                if (error) {

                    setError(
                        error.message
                    );

                } else {

                    setMessage(
                        "Account created! Check your email to confirm your account."
                    );

                }

            } else {

                const { error } =
                    await supabase.auth.signInWithPassword({
                        email,
                        password,
                    });


                if (error) {

                    setError(
                        error.message
                    );

                }

            }

        } catch (error) {

            setError(
                "Something went wrong. Please try again."
            );

            console.error(error);

        } finally {

            setLoading(false);

        }
    };


    return (

        <div className="auth-page">

            <div className="auth-card">


                <div className="auth-logo">

                    <div className="logoIcon">
                        &lt;/&gt;
                    </div>

                    <span>
                        Coder<span className="purple">
                            Pro
                        </span>
                    </span>

                </div>


                <h1>

                    {isSignup
                        ? "Create your account"
                        : "Welcome back"}

                </h1>


                <p>

                    {isSignup
                        ? "Start coding smarter with CoderPro."
                        : "Login to continue to CoderPro."}

                </p>


                <form onSubmit={handleAuth}>


                    <input
                        type="email"
                        placeholder="Email address"
                        value={email}
                        onChange={(e) =>
                            setEmail(
                                e.target.value
                            )
                        }
                        required
                    />


                    <input
                        type="password"
                        placeholder="Password"
                        value={password}
                        onChange={(e) =>
                            setPassword(
                                e.target.value
                            )
                        }
                        required
                        minLength={6}
                    />


                    {error && (

                        <div className="auth-error">
                            {error}
                        </div>

                    )}


                    {message && (

                        <div className="auth-message">
                            {message}
                        </div>

                    )}


                    <button
                        type="submit"
                        disabled={loading}
                    >

                        {loading
                            ? "Please wait..."
                            : isSignup
                                ? "Create Account"
                                : "Login"}

                    </button>


                </form>


                <button
                    className="auth-switch"
                    onClick={() => {

                        setIsSignup(
                            !isSignup
                        );

                        setError("");

                        setMessage("");

                    }}
                >

                    {isSignup
                        ? "Already have an account? Login"
                        : "Don't have an account? Sign up"}

                </button>


            </div>

        </div>

    );
}


export default App;