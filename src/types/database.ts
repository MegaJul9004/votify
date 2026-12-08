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
          created_at: string;
        };
        Insert: {
          id?: string;
          poll_id: string;
          author_id: string;
          scope: "public" | "faction";
          option_id?: string | null;
          body: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          poll_id?: string;
          author_id?: string;
          scope?: "public" | "faction";
          option_id?: string | null;
          body?: string;
          created_at?: string;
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
      direct_messages: {
        Row: {
          id: string;
          sender_id: string;
          recipient_id: string;
          body: string;
          created_at: string;
          read_at: string | null;
        };
        Insert: {
          id?: string;
          sender_id: string;
          recipient_id: string;
          body: string;
          created_at?: string;
          read_at?: string | null;
        };
        Update: {
          id?: string;
          sender_id?: string;
          recipient_id?: string;
          body?: string;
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
      get_poll_comments: {
        Args: {
          p_poll_id: string;
          p_scope: string;
        };
        Returns: {
          id: string;
          body: string;
          created_at: string;
          author_id: string;
          author_username: string;
          author_display_name: string | null;
          author_avatar_url: string | null;
          author_option_id: string | null;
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
  created_at: string;
  creator_id: string;
  creator_username: string;
  creator_display_name: string | null;
  total_votes: number;
  recent_votes: number;
  comment_count: number;
  options: FeedOption[];
}
