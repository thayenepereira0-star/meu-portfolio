const sky = document.querySelector(".stars");

for (let i = 0; i < 35; i++) {

    const star = document.createElement("span");
    const size = Math.random() * 1.8 + 0.7;

    star.classList.add("star");

    star.style.left = `${20 + Math.random() * 60}%`;
    star.style.top = `${Math.random() * 42}%`;

    star.style.width = `${size}px`;
    star.style.height = `${size}px`;

    star.style.animationDuration = `${4 + Math.random() * 8}s`;
    star.style.animationDelay = `${-Math.random() * 10}s`;

    sky.appendChild(star);
}