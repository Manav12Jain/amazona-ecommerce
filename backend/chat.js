import { chatAccount } from './utils.js';

async function chatAccountSafe(token) {
  try {
    return await chatAccount(token);
  } catch {
    return null;
  }
}

export default function registerChat(io) {
  const users = [];
  const onlineAdmin = () => users.find((user) => user.isAdmin && user.online);
  const onlineUser = (id) => users.find((user) => user._id === id && user.online);

  io.on('connection', (socket) => {
    let remaining = 60;
    let reset = Date.now() + 60000;
    socket.on('disconnect', () => {
      const user = users.find((x) => x.socketId === socket.id);
      if (user) {
        user.online = false;
        const admin = onlineAdmin();
        if (admin) {
          io.to(admin.socketId).emit('updateUser', user);
        }
      }
    });
    socket.on('onLogin', async (input) => {
      if (socket.account || socket.pendingLogin) return;
      socket.pendingLogin = true;
      const account = await chatAccountSafe(input?.token);
      if (!account || account.suspended || !socket.connected) return socket.disconnect();
      const { _id, name, isAdmin } = account;
      const user = { _id, name, isAdmin };
      socket.join('account:' + _id);
      socket.account = user;
      const updatedUser = {
        ...user,
        online: true,
        socketId: socket.id,
        messages: [],
      };
      const existUser = users.find((x) => x._id === updatedUser._id);
      if (existUser) {
        Object.assign(existUser, user);
        existUser.socketId = socket.id;
        existUser.online = true;
      } else {
        users.push(updatedUser);
      }
      const admin = onlineAdmin();
      if (admin) {
        io.to(admin.socketId).emit('updateUser', updatedUser);
      }
      if (updatedUser.isAdmin) {
        io.to(updatedUser.socketId).emit('listUsers', users);
      }
    });

    socket.on('onUserSelected', (user) => {
      if (!socket.account?.isAdmin || typeof user?._id !== 'string') return;
      const admin = onlineAdmin();
      if (admin) {
        const existUser = users.find((x) => x._id === user._id);
        io.to(admin.socketId).emit('selectUser', existUser);
      }
    });

    socket.on('onMessage', (input) => {
      if (!socket.account || typeof input?.body !== 'string' || !input.body.trim() || input.body.length > 4000) return;
      if (Date.now() >= reset) {
        reset = Date.now() + 60000;
        remaining = 60;
      }
      if (remaining-- <= 0) return;
      const { _id, name, isAdmin } = socket.account;
      const message = { _id: isAdmin ? input._id : _id, name, isAdmin, body: input.body };
      if (message.isAdmin) {
        const user = onlineUser(message._id);
        if (user) {
          io.to(user.socketId).emit('message', message);
          user.messages.push(message);
        }
      } else {
        const admin = onlineAdmin();
        if (admin) {
          io.to(admin.socketId).emit('message', message);
          const user = onlineUser(message._id);
          user?.messages.push(message);
        } else {
          io.to(socket.id).emit('message', {
            name: 'Admin',
            body: 'Sorry. I am not online right now',
          });
        }
      }
    });
  });
}
