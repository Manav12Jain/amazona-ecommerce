import socketIOClient from 'socket.io-client';

export function connectChat() {
  return socketIOClient(window.location.origin);
}

export function loginToChat(socket, { token }) {
  socket.emit('onLogin', { token });
}

export function scrollMessages(element) {
  if (element) {
    element.scrollBy({
      top: element.clientHeight,
      left: 0,
      behavior: 'smooth',
    });
  }
}
