export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          username: string;
          display_name: string | null;
          avatar_url: string | null;
          show_name_default: boolean;
          ads_enabled: boolean;
          friend_code: string | null;
          dm_privacy: "everyone" | "friends";
          e2ee_public_key: Json | null;
          push_enabled: boolean;
          push_chats: boolean;
          push_replies: boolean;
          push_trends: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          username: string;
          display_name?: string | null;
          avatar_url?: string | null;
          show_name_default?: boolean;
          ads_enabled?: boolean;
          friend_code?: string | null;
          dm_privacy?: "everyone" | "friends";
          e2ee_public_key?: Json | null;
          push_enabled?: boolean;
          push_chats?: boolean;
          push_replies?: boolean;
          push_trends?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          username?: string;
          display_name?: string | null;
          avatar_url?: string | null;
          show_name_default?: boolean;
          ads_enabled?: boolean;
          friend_code?: string | null;
          dm_privacy?: "everyone" | "friends";
          e2ee_public_key?: Json | null;
          push_enabled?: boolean;
          push_chats?: boolean;
          push_replies?: boolean;
          push_trends?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      polls: {
        Row: {
          id: string;
          creator_id: string;
          title: string;
          description: string | null;
          cover_image_url: string | null;
          ends_at: string | null;
          voter_list_public: boolean;
          allow_custom_answers: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          creator_id: string;
          title: string;
          description?: string | null;
          cover_image_url?: string | null;
          ends_at?: string | null;
          voter_list_public?: boolean;
          allow_custom_answers?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          creator_id?: string;
          title?: string;
          description?: string | null;
          cover_image_url?: string | null;
          ends_at?: string | null;
          voter_list_public?: boolean;
          allow_custom_answers?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "polls_creator_id_fkey";
            columns: ["creator_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      poll_options: {
        Row: {
          id: string;
          poll_id: string;
          label: string;
          image_url: string | null;
          position: number;
        };
        Insert: {
          id?: string;
          poll_id: string;
          label: string;
          image_url?: string | null;
          position: number;
        };
        Update: {
          id?: string;
          poll_id?: string;
          label?: string;
          image_url?: string | null;
          position?: number;
        };
        Relationships: [
          {
            foreignKeyName: "poll_options_poll_id_fkey";
            columns: ["poll_id"];
            isOneToOne: false;
            referencedRelation: "polls";
            referencedColumns: ["id"];
          },
        ];
      };
      poll_custom_answers: {
        Row: {
          id: string;
          poll_id: string;
          author_id: string | null;
          author_label: string;
          author_token_hash: string | null;
          body: string;
          created_at: string;
          edited_at: string | null;
        };
        Insert: {
          id?: string;
          poll_id: string;
          author_id?: string | null;
          author_label?: string;
          author_token_hash?: string | null;
          body: string;
          created_at?: string;
          edited_at?: string | null;
        };
        Update: {
          id?: string;
          poll_id?: string;
          author_id?: string | null;
          author_label?: string;
          author_token_hash?: string | null;
          body?: string;
          created_at?: string;
          edited_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "poll_custom_answers_poll_id_fkey";
            columns: ["poll_id"];
            isOneToOne: false;
            referencedRelation: "polls";
            referencedColumns: ["id"];
          },
        ];
      };
      poll_custom_answer_likes: {
        Row: {
          id: string;
          answer_id: string;
          user_id: string | null;
          voter_token_hash: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          answer_id: string;
          user_id?: string | null;
          voter_token_hash?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          answer_id?: string;
          user_id?: string | null;
          voter_token_hash?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      votes: {
        Row: {
          vote_id: string;
          poll_id: string;
          option_id: string;
          user_id: string | null;
          created_at: string;
          show_username: boolean;
          voter_token_hash: string | null;
          fingerprint_hash: string | null;
        };
        Insert: {
          vote_id?: string;
          poll_id: string;
          option_id: string;
          user_id?: string | null;
          created_at?: string;
          show_username?: boolean;
          voter_token_hash?: string | null;
          fingerprint_hash?: string | null;
        };
        Update: {
          vote_id?: string;
          poll_id?: string;
          option_id?: string;
          user_id?: string | null;
          created_at?: string;
          show_username?: boolean;
          voter_token_hash?: string | null;
          fingerprint_hash?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "votes_poll_id_fkey";
            columns: ["poll_id"];
            isOneToOne: false;
            referencedRelation: "polls";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "votes_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      comments: {
        Row: {
          id: string;
          poll_id: string;
          author_id: string;
          scope: "public" | "faction";
          option_id: string | null;
          body: string;
          reply_to_id: string | null;
          created_at: string;
          edited_at: string | null;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          poll_id: string;
          author_id: string;
          scope: "public" | "faction";
          option_id?: string | null;
          body: string;
          reply_to_id?: string | null;
          created_at?: string;
          edited_at?: string | null;
          deleted_at?: string | null;
        };
        Update: {
          id?: string;
          poll_id?: string;
          author_id?: string;
          scope?: "public" | "faction";
          option_id?: string | null;
          body?: string;
          reply_to_id?: string | null;
          created_at?: string;
          edited_at?: string | null;
          deleted_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "comments_poll_id_fkey";
            columns: ["poll_id"];
            isOneToOne: false;
            referencedRelation: "polls";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "comments_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      friendships: {
        Row: {
          id: string;
          requester_id: string;
          addressee_id: string;
          status: "pending" | "accepted" | "declined";
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          requester_id: string;
          addressee_id: string;
          status?: "pending" | "accepted" | "declined";
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          requester_id?: string;
          addressee_id?: string;
          status?: "pending" | "accepted" | "declined";
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_blocks: {
        Row: {
          blocker_id: string;
          blocked_id: string;
          block_level: "full" | "dm_only";
          created_at: string;
        };
        Insert: {
          blocker_id: string;
          blocked_id: string;
          block_level: "full" | "dm_only";
          created_at?: string;
        };
        Update: {
          blocker_id?: string;
          blocked_id?: string;
          block_level?: "full" | "dm_only";
          created_at?: string;
        };
        Relationships: [];
      };
      direct_messages: {
        Row: {
          id: string;
          sender_id: string;
          recipient_id: string;
          body: string;
          reply_to_id: string | null;
          is_encrypted: boolean;
          iv: string | null;
          edited_at: string | null;
          deleted_at: string | null;
          created_at: string;
          read_at: string | null;
        };
        Insert: {
          id?: string;
          sender_id: string;
          recipient_id: string;
          body: string;
          reply_to_id?: string | null;
          is_encrypted?: boolean;
          iv?: string | null;
          edited_at?: string | null;
          deleted_at?: string | null;
          created_at?: string;
          read_at?: string | null;
        };
        Update: {
          id?: string;
          sender_id?: string;
          recipient_id?: string;
          body?: string;
          reply_to_id?: string | null;
          is_encrypted?: boolean;
          iv?: string | null;
          edited_at?: string | null;
          deleted_at?: string | null;
          created_at?: string;
          read_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "direct_messages_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "direct_messages_recipient_id_fkey";
            columns: ["recipient_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      group_chats: {
        Row: {
          id: string;
          name: string;
          creator_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          creator_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          creator_id?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      group_chat_members: {
        Row: {
          group_id: string;
          user_id: string;
          joined_at: string;
        };
        Insert: {
          group_id: string;
          user_id: string;
          joined_at?: string;
        };
        Update: {
          group_id?: string;
          user_id?: string;
          joined_at?: string;
        };
        Relationships: [];
      };
      group_messages: {
        Row: {
          id: string;
          group_id: string;
          sender_id: string;
          body: string;
          reply_to_id: string | null;
          edited_at: string | null;
          deleted_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          group_id: string;
          sender_id: string;
          body: string;
          reply_to_id?: string | null;
          edited_at?: string | null;
          deleted_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          group_id?: string;
          sender_id?: string;
          body?: string;
          reply_to_id?: string | null;
          edited_at?: string | null;
          deleted_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          id: string;
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          endpoint?: string;
          p256dh?: string;
          auth?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      feedback: {
        Row: {
          id: string;
          user_id: string | null;
          category: "bug" | "feature" | "other";
          message: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          category: "bug" | "feature" | "other";
          message: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          category?: "bug" | "feature" | "other";
          message?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "feedback_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      app_settings: {
        Row: {
          id: number;
          admin_user_id: string | null;
          show_credits_nav: boolean;
          guest_voting_enabled: boolean;
          announcement_text: string | null;
          updated_at: string;
        };
        Insert: {
          id?: number;
          admin_user_id?: string | null;
          show_credits_nav?: boolean;
          guest_voting_enabled?: boolean;
          announcement_text?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: number;
          admin_user_id?: string | null;
          show_credits_nav?: boolean;
          guest_voting_enabled?: boolean;
          announcement_text?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      get_poll_results: {
        Args: { p_poll_id: string };
        Returns: {
          option_id: string;
          vote_count: number;
        }[];
      };
      get_poll_vote_timeline: {
        Args: { p_poll_id: string };
        Returns: {
          option_id: string;
          created_at: string;
        }[];
      };
      get_poll_voters: {
        Args: { p_poll_id: string };
        Returns: {
          option_id: string;
          user_id: string;
          username: string;
          display_name: string | null;
          avatar_url: string | null;
        }[];
      };
      get_poll_friend_votes: {
        Args: { p_poll_id: string };
        Returns: {
          option_id: string;
          user_id: string;
          username: string;
          display_name: string | null;
          avatar_url: string | null;
        }[];
      };
      get_my_vote: {
        Args: { p_poll_id: string };
        Returns: string | null;
      };
      cast_vote: {
        Args: {
          p_poll_id: string;
          p_option_id: string;
          p_show_username?: boolean | null;
          p_voter_token_hash?: string | null;
          p_fingerprint_hash?: string | null;
        };
        Returns: string;
      };
      get_my_vote_status: {
        Args: {
          p_poll_id: string;
          p_voter_token_hash?: string | null;
          p_fingerprint_hash?: string | null;
        };
        Returns: string | null;
      };
      create_poll: {
        Args: {
          p_title: string;
          p_description: string | null;
          p_cover_image_url: string | null;
          p_ends_at: string | null;
          p_voter_list_public: boolean;
          p_options: Json;
          p_allow_custom_answers?: boolean;
        };
        Returns: string;
      };
      get_poll_feed: {
        Args: {
          p_sort?: string;
          p_limit?: number;
          p_offset?: number;
        };
        Returns: {
          id: string;
          title: string;
          description: string | null;
          cover_image_url: string | null;
          ends_at: string | null;
          voter_list_public: boolean;
          allow_custom_answers: boolean;
          created_at: string;
          creator_id: string;
          creator_username: string;
          creator_display_name: string | null;
          total_votes: number;
          recent_votes: number;
          comment_count: number;
          options: Json;
        }[];
      };
      get_poll_custom_answers: {
        Args: {
          p_poll_id: string;
          p_voter_token_hash?: string | null;
        };
        Returns: {
          id: string;
          poll_id: string;
          author_id: string | null;
          author_label: string;
          body: string;
          created_at: string;
          edited_at: string | null;
          like_count: number;
          liked_by_me: boolean;
          is_mine: boolean;
        }[];
      };
      update_custom_answer: {
        Args: {
          p_answer_id: string;
          p_body: string;
          p_voter_token_hash?: string | null;
        };
        Returns: undefined;
      };
      delete_custom_answer: {
        Args: {
          p_answer_id: string;
          p_voter_token_hash?: string | null;
        };
        Returns: undefined;
      };
      toggle_custom_answer_like: {
        Args: {
          p_answer_id: string;
          p_voter_token_hash?: string | null;
        };
        Returns: boolean;
      };
      get_poll_comments: {
        Args: {
          p_poll_id: string;
          p_scope: string;
        };
        Returns: {
          id: string;
          body: string;
          created_at: string;
          edited_at: string | null;
          deleted_at: string | null;
          author_id: string;
          author_username: string;
          author_display_name: string | null;
          author_avatar_url: string | null;
          author_option_id: string | null;
          reply_to_id: string | null;
          reply_body: string | null;
          reply_author_name: string | null;
        }[];
      };
      search_users: {
        Args: { p_query: string };
        Returns: {
          id: string;
          username: string;
          display_name: string | null;
          avatar_url: string | null;
          friend_code: string | null;
        }[];
      };
      get_my_conversations: {
        Args: Record<PropertyKey, never>;
        Returns: {
          user_id: string;
          username: string;
          display_name: string | null;
          avatar_url: string | null;
          last_body: string;
          last_at: string;
          last_sender_id: string;
          unread_count: number;
        }[];
      };
      create_group_chat: {
        Args: {
          p_name: string;
          p_member_ids: string[];
        };
        Returns: string;
      };
      get_my_group_chats: {
        Args: Record<PropertyKey, never>;
        Returns: {
          group_id: string;
          name: string;
          member_count: number;
          last_body: string | null;
          last_at: string;
          last_sender_name: string | null;
        }[];
      };
      get_group_messages: {
        Args: { p_group_id: string };
        Returns: {
          id: string;
          group_id: string;
          sender_id: string;
          sender_username: string;
          sender_display_name: string | null;
          body: string;
          reply_to_id: string | null;
          reply_body: string | null;
          reply_sender_name: string | null;
          edited_at: string | null;
          deleted_at: string | null;
          created_at: string;
        }[];
      };
      get_push_targets: {
        Args: {
          p_recipient_ids: string[];
          p_category: string;
        };
        Returns: {
          subscription_id: string;
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
        }[];
      };
      is_app_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      get_public_app_settings: {
        Args: Record<PropertyKey, never>;
        Returns: {
          show_credits_nav: boolean;
          guest_voting_enabled: boolean;
          announcement_text: string | null;
          is_admin: boolean;
        }[];
      };
      claim_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      admin_update_settings: {
        Args: {
          p_show_credits_nav?: boolean | null;
          p_guest_voting_enabled?: boolean | null;
          p_announcement_text?: string | null;
          p_clear_announcement?: boolean;
        };
        Returns: undefined;
      };
      admin_get_dashboard_stats: {
        Args: Record<PropertyKey, never>;
        Returns: {
          total_users: number;
          total_polls: number;
          active_polls: number;
          total_votes: number;
          total_comments: number;
          total_feedback: number;
        }[];
      };
      admin_list_polls: {
        Args: { p_limit?: number };
        Returns: {
          id: string;
          title: string;
          created_at: string;
          ends_at: string | null;
          creator_username: string;
          creator_display_name: string | null;
          total_votes: number;
          comment_count: number;
        }[];
      };
      admin_delete_poll: {
        Args: { p_poll_id: string };
        Returns: undefined;
      };
      admin_end_poll_now: {
        Args: { p_poll_id: string };
        Returns: undefined;
      };
      admin_list_feedback: {
        Args: { p_limit?: number };
        Returns: {
          id: string;
          category: string;
          message: string;
          created_at: string;
          author_username: string | null;
          author_display_name: string | null;
        }[];
      };
      admin_delete_feedback: {
        Args: { p_feedback_id: string };
        Returns: undefined;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type Poll = Database["public"]["Tables"]["polls"]["Row"];
export type PollOption = Database["public"]["Tables"]["poll_options"]["Row"];
export type Vote = Database["public"]["Tables"]["votes"]["Row"];

export interface FeedOption {
  id: string;
  label: string;
  image_url: string | null;
  position: number;
  vote_count: number;
}

export interface FeedPoll {
  id: string;
  title: string;
  description: string | null;
  cover_image_url: string | null;
  ends_at: string | null;
  voter_list_public: boolean;
  allow_custom_answers?: boolean;
  created_at: string;
  creator_id: string;
  creator_username: string;
  creator_display_name: string | null;
  total_votes: number;
  recent_votes: number;
  comment_count: number;
  options: FeedOption[];
}
