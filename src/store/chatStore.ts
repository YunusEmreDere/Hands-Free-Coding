import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { ChatStore, Message, Chat } from '../types'; // Kendi types yoluna göre kontrol edebilirsin

const useChatStore = create<ChatStore>()(
  persist(
    (set, get) => ({
      // --- BAŞLANGIÇ DURUMU (STATE) ---
      messages: [],
      chatHistory: [],
      currentChatId: null,

      // --- AKSİYONLAR (ACTIONS) ---

      // 1. Yeni Mesaj Ekleme
      addMessage: (message: Message) => {
        set((state) => {
          const newMessages = [...state.messages, message];

          // Aktif bir sohbet varsa, sidebar geçmişini de anlık güncelle
          let updatedHistory = state.chatHistory;
          if (state.currentChatId !== null) {
            updatedHistory = state.chatHistory.map((chat) =>
              chat.id === state.currentChatId
                ? { ...chat, messages: newMessages }
                : chat
            );
          }

          return {
            messages: newMessages,
            chatHistory: updatedHistory,
          };
        });
      },

      // 2. WebSocket Akışı İçin Son Mesajı Güncelleme
      updateLastMessage: (content: string) => {
        set((state) => {
          const newMessages = [...state.messages];
          const lastIndex = newMessages.length - 1;

          if (lastIndex < 0) return {};

          const lastMessage = newMessages[lastIndex];
          newMessages[lastIndex] = {
            ...lastMessage,
            content: lastMessage.content + content,
          };

          let updatedHistory = state.chatHistory;
          if (state.currentChatId !== null) {
            updatedHistory = state.chatHistory.map((chat) =>
              chat.id === state.currentChatId
                ? { ...chat, messages: newMessages }
                : chat
            );
          }

          return {
            messages: newMessages,
            chatHistory: updatedHistory,
          };
        });
      },

      // 3. Yeni Sohbet Oluşturma (Arayüze Sadık Kalındı: () => void)
      createNewChat: async () => {
        const token = localStorage.getItem("token");
        if (!token) return;

        try {
          // 🚨 DÜZELTİLDİ: /register yerine artık doğru yeni session endpoint'ine istek atıyoruz!
          const res = await fetch("http://localhost:8000/new-session", { 
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token: token })
          }); 
          const data = await res.json();

          if (data.session_id) {
            const dbSessionId = data.session_id;
            const { chatHistory } = get();

            const initialMessage: Message = {
              role: 'assistant',
              content: 'Merhaba! Yeni bir oturum başlattınız. Kodunuzla ilgili ne sormak istersiniz?'
            };

            const newChat: Chat = {
              id: dbSessionId,
              title: `Sohbet #${dbSessionId}`,
              messages: [initialMessage]
            };

            set({
              chatHistory: [...chatHistory, newChat],
              currentChatId: dbSessionId,
              messages: newChat.messages
            });
            
            localStorage.setItem("session_id", dbSessionId.toString());
          }
        } catch (error) {
          console.error("Yeni sohbet oluşturulurken hata:", error);
        }
      },

      loadUserHistory: async () => {
        const token = localStorage.getItem("token");
        if (!token) return;

        try {
          const res = await fetch(`http://localhost:8000/user-sessions?token=${token}`);
          if (!res.ok) throw new Error("Oturum listesi çekilemedi.");
          
          const data = await res.json();
          const sessions: Chat[] = data.sessions || [];

          if (sessions.length > 0) {
            // En son aktif olan sohbeti seç ve onun mesajlarını DB'den yükle
            const latestSessionId = sessions[0].id;
            set({
              chatHistory: sessions,
              currentChatId: latestSessionId
            });
            
            // Son sohbetin mesajlarını da otomatik doldur
            const store = get();
            await store.loadMessagesFromDb(latestSessionId.toString());
          }
        } catch (error) {
          console.error("Kullanıcı geçmişi yüklenirken hata:", error);
        }
      },

      // 4. Sohbetler Arası Geçiş
      switchChat: (chatId: number) => {
        const { chatHistory } = get();

        const targetChat = chatHistory.find((c) => c.id === chatId);

        if (targetChat) {
          set({
            currentChatId: chatId,
            messages: targetChat.messages
          });
          localStorage.setItem("session_id", chatId.toString());
        }
      },

      // 5. Veritabanından Mesaj Geçmişini Yükleme (Eksiksiz İptal/Hata Kontrollü)
      loadMessagesFromDb: async (sessionId: string) => {
        const token = localStorage.getItem("token");

        if (!token) return;

        try {
          // Backend'de mesajları çeken endpoint'ine istek atıyoruz
          const res = await fetch(`http://localhost:8000/messages/${sessionId}`, {
            headers: { "Authorization": `Bearer ${token}` }
          });
          
          if (!res.ok) throw new Error("Mesajlar db'den çekilemedi.");
          
          const data = await res.json();
          
          // Gelen veri dizisini Message tipine map'le (backend 'role' ve 'content' döndüğü için uyumludur)
          const dbMessages: Message[] = data.messages || [];

          set((state) => {
            // Mevcut chatHistory içindeki ilgili sohbetin mesajlarını da güncelle
            const updatedHistory = state.chatHistory.map((chat) =>
              chat.id === parseInt(sessionId)
                ? { ...chat, messages: dbMessages }
                : chat
            );

            return {
              messages: dbMessages,
              chatHistory: updatedHistory,
              currentChatId: parseInt(sessionId)
            };
          });
        } catch (error) {
          console.error("loadMessagesFromDb hatası:", error);
        }
      },

      // 6. Aktif Sohbetin Çalışma Yolu Bilgisini Güncelleme
      setCurrentChatPath: (path: string) => {
        set((state) => {
          if (state.currentChatId === null) return {};
          return {
            chatHistory: state.chatHistory.map(chat =>
              chat.id === state.currentChatId
                ? { ...chat, rootPath: path }
                : chat
            )
          };
        });
      },

      // 7. Oturumu ve Önbelleği Temizleme (Hesaplar arası sızmayı önleyen kritik hamle)
      clearSession: () => {
        // Kimlik bilgilerini uçur
        localStorage.removeItem("token");
        localStorage.removeItem("session_id");
        localStorage.removeItem("username");

        localStorage.removeItem("voicecode-chat-storage");

        // Zustand'ın persist ettiği tüm state'i sıfırla (Böylece sonraki hesap eskileri göremez)
        set({ 
          messages: [], 
          chatHistory: [], 
          currentChatId: null 
        });
      }
    }),
    {
      name: 'voicecode-chat-storage', // Tarayıcı önbellek ismi
    }
  )
);

export default useChatStore;