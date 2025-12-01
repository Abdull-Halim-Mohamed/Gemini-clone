const container = document.querySelector(".container");
const chatsContainer = document.querySelector(".chats-container")
const promptForm = document.querySelector(".prompt-form");
const promptInput = promptForm.querySelector(".prompt-input");
const fileInput = promptForm.querySelector("#file-input");
const fileUploadWrapper = promptForm.querySelector(".file-upload-wrapper");
const themeToggler = document.querySelector("#theme-toggle-btn");
const sidebarToggleBtn = document.getElementById("sidebar-toggle");
const sidebar = document.getElementById("sidebar");

// API Setup
const API_KEY = "AIzaSyAEViinWhayNXo8mitpn0M3oxUk4av9Gvc";
const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${API_KEY}`;

let typingInterval;
let controller;
let userMessage = "";
const chatHistory = [];
const userData = { message: "", file: {} };

const createMsgElement = (content, ...classes) => {
    const div = document.createElement("div");
    div.classList.add("message", ...classes);
    div.innerHTML = content;
    return div;
}

// Scroll to the bottom of the container
const scrollToBottom = () => container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });

const typingEffect = (text, textElement, botMsgDiv) => {
    textElement.textContent = "";
    let charIndex = 0;

    typingInterval = setInterval(() => {
        if (charIndex < text.length) {
            textElement.textContent += text.charAt(charIndex++);
            scrollToBottom();
        } else {
            clearInterval(typingInterval);
            botMsgDiv.classList.remove("loading");
            document.body.classList.remove("bot-responding");
        }
    }, 20);
}

// Make the API Call and generate the bot's response
const generateResponse = async (botMsgHTML) => {
    const textElement = botMsgHTML.querySelector(".message-text");
    controller = new AbortController();
    // Add user message and file data to chat hisory
    chatHistory.push({
        role: "user",
        parts: [{ text: userMessage }, ...(userData.file.data ?
            [
                {
                    inline_data: {
                        mime_type: userData.file.mime_type,
                        data: userData.file.data
                    }
                }
            ]
            : [])]
    });


    try {
        const response = await fetch(API_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ contents: chatHistory }),
            signal: controller.signal,
        });

        const data = await response.json();
        if (!response.ok) throw new Error(data.error.message);

        // Process the response text and display with typing effect
        const responseText = data.candidates[0].content.parts[0].text.replace(/\*\*([^*]+)\*\*/g, "$1").trim();
        typingEffect(responseText, textElement, botMsgHTML);

        // textElement.textContent = responseText;
        chatHistory.push({
            role: "model",
            parts: [{ text: responseText }]
        });
        localStorage.setItem("chatHistory", JSON.stringify(chatHistory));
        // console.log(chatHistory);
    } catch (error) {
        textElement.style.color = "#d62939";
        textElement.textContent = error.name === "AbortError" ? "Response generation stopped." : error.message;
        botMsgDiv.classList.remove("loading");
        document.body.classList.remove("bot-responding");
        scrollToBottom();
    } finally {
        userData.file = {};
    }
    // generateResponse();
}

const handleFormSubmit = (event) => {
    event.preventDefault();
    userMessage = promptInput.value.trim();

    if (!userMessage || document.body.classList.contains("bot-responding"))
        return;

    promptInput.value = "";
    userData.message = userMessage;
    document.body.classList.add("bot-responding", "chats-active");
    fileUploadWrapper.classList.remove("active", "img-attached", "file-attached");

    // Generate user message HTML and add in the chats container
    // console.log(userMessage);
    const userMsgHTML = `<p class="message-text"></p> 
    ${userData.file.data ? (userData.file.isImage ? `<img src="data: ${userData.file.mime_type};base64, 
        ${userData.file.data}" class="img-attachment" />` : `<p class="file-attachment"><span 
        class="material-symbols-rounded">description</span>${userData.file.fileName}</p>`) : ""}`;
    const userMsgDiv = createMsgElement(userMsgHTML, "user-message");

    userMsgDiv.querySelector(".message-text").textContent = userMessage;
    chatsContainer.appendChild(userMsgDiv);
    scrollToBottom();

    setTimeout(() => {
        // Generate bot message HTML and add in the chats container after 600ms
        const botMsgHTML = `<img src="assets/item/gemini.svg" class="avatar"><p class="message-text">Just a sec...</p>`;
        const botMsgDiv = createMsgElement(botMsgHTML, "bot-message", "loading");
        chatsContainer.appendChild(botMsgDiv);
        scrollToBottom();
        generateResponse(botMsgDiv);
    }, 600)
}

// handle file input change (file upload) and get the file selected

fileInput.addEventListener("change", () => {
    const file = fileInput.files[0];
    if (!file) return;

    const isImage = file.type.startsWith("image/");
    const reader = new FileReader();
    reader.readAsDataURL(file);

    reader.onload = (event) => {
        fileInput.value = "";
        const base64String = event.target.result.split(",")[1];
        fileUploadWrapper.querySelector(".file-preview").src = event.target.result;
        fileUploadWrapper.classList.add("active", isImage ? "img-attached" : "file-attached");

        // Stores file data in userData object
        userData.file = { fileName: file.name, data: base64String, mime_type: file.type, isImage };
    }
});

// Cancel file upload
document.querySelector("#cancel-file-btn").addEventListener("click", () => {
    userData.file = {};
    fileUploadWrapper.classList.remove("active", "img-attached", "file-attached");
});

// Stop ongoing bot response
document.querySelector("#stop-response-btn").addEventListener("click", () => {
    userData.file = {};
    controller?.abort();
    clearInterval(typingInterval);

    const loadingMsg = chatsContainer.querySelector(".bot-message.loading");
    if (loadingMsg) {
        const msgText = loadingMsg.querySelector(".message-text");
        msgText.textContent = "Response generation stopped.";
        msgText.style.color = "#d62939";
        loadingMsg.classList.remove("loading");
    }

    document.body.classList.remove("bot-responding");
    // Don't remove chats-active unless no chats remain
    if (!chatsContainer.children.length) {
        document.body.classList.remove("chats-active");
    }

    scrollToBottom();
});


// Handle suggestion click
document.querySelectorAll(".suggestions-item").forEach(item => {
    item.addEventListener("click", () => {
        promptInput.value = item.querySelector(".text").textContent;
        promptForm.dispatchEvent(new Event("submit"));
    });
});

// // Delete all chats
document.querySelector("#delete-chats-btn").addEventListener("click", () => {
    chatHistory.length = 0;
    chatsContainer.innerHTML = "";
    localStorage.remove("chatHistory");
    document.body.classList.remove("bot-responding", "chats-active");
});

// Show/ hide controls for mobile on prompt input focus
document.addEventListener("click", ({ target }) => {
    const wrapper = document.querySelector(".prompt-wrapper");
    const shouldHide = target.classList.contains("prompt-input") || (wrapper.classList.contains
        ("hide-controls") && (target.id === "add-file-btn" || target.id === "stop-response-btn"));
    wrapper.classList.toggle("hide-controls", shouldHide);
});

// Toggle dark/ light theme
themeToggler.addEventListener("click", () => {
    const isLightTheme = document.body.classList.toggle("light-theme");
    localStorage.setItem("themeColor", isLightTheme ? "light_mode" : "dark_mode");
    themeToggler.textContent = isLightTheme ? "dark_mode" : "light_mode";
});

// set initial theme from local storage
const isLightTheme = localStorage.getItem("themeColor") === "light_mode";
document.body.classList.toggle("light-theme", isLightTheme);
themeToggler.textContent = isLightTheme ? "dark_mode" : "light_mode";


sidebarToggleBtn.addEventListener("click", (event) => {
    if (!sidebar.contains(event.target) && event.target !== sidebarToggleBtn)
        sidebar.classList.toggle("open");
});


promptForm.addEventListener("submit", handleFormSubmit);
promptForm.querySelector("#add-file-btn").addEventListener("click", () => fileInput.click());

// Handle sidebar item clicks
document.querySelectorAll(".sidebar-item").forEach(item => {
    item.addEventListener("click", () => {
        const option = item.dataset.option;

        // Update the header text to reflect selected option
        const heading = document.querySelector(".heading");
        const subHeading = document.querySelector(".sub-heading");

        switch (option) {
            case "new-chat":
                chatsContainer.innerHTML = "";
                chatHistory.length = 0;
                document.body.classList.remove("bot-responding", "chats-active");
                document.querySelector(".suggestions").style.display = "none";
                subHeading.textContent = "Start a New Chat..";
                break;

            case "search-history":
                heading.textContent = "Your Search History";
                subHeading.textContent = "View your past conversations here.";
                // You can render old chats if stored in localStorage or backend
                const savedHistory = JSON.parse(localStorage.getItem("chatHistory")) || [];
                chatsContainer.innerHTML = "";

                savedHistory.forEach(chat => {
                    if (chat.role === "user") {
                        const userDiv = createMsgElement(`<p class="message-text">${chat.parts[0].text}</p>`, "user-message");
                        chatsContainer.appendChild(userDiv);
                    } else if (chat.role === "model") {
                        const botDiv = createMsgElement(
                            `<img src="assets/item/gemini.svg" class="avatar"><p class="message-text">${chat.parts[0].text}</p>`,
                            "bot-message"
                        );
                        chatsContainer.appendChild(botDiv);
                    }
                });
                document.body.classList.add("chats-active");
                scrollToBottom();
                break;
        
            case "documents":
                heading.textContent = "Documents Section";
                subHeading.textContent = "Manage your uploaded files.";
                break;

            case "ideas":
                heading.textContent = "Creative Ideas";
                subHeading.textContent = "Explore fresh prompts or innovations.";
                break;

            case "settings":
                heading.textContent = "Settings";
                subHeading.textContent = "Customize your chatbot experience.";
                break;

            default:
                heading.textContent = "Gemini";
                subHeading.textContent = "How can I assist you!?";
        }

        // Optionally, close sidebar on mobile
        sidebar.classList.remove("open");
    });
});

