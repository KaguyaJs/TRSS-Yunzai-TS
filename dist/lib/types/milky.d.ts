import type { FileInput, ID, MessageElement, Sendable } from "./core.ts";
import type { Client, ContactInfo, FrameworkEvent } from "./events.ts";
import type { PacketBody, WireElement, WireReply } from "./protocol.ts";
export type Scene = "group" | "private";
export interface MilkyContact extends ContactInfo {
    uin?: ID;
    member?: MilkyContact;
    friend?: MilkyContact;
    group?: MilkyContact;
}
export interface MilkyActions {
    get_login_info: MilkyContact;
    get_impl_info: {
        impl_name?: string;
        impl_version?: string;
    };
    get_friend_list: {
        friends?: MilkyContact[];
    };
    get_group_list: {
        groups?: MilkyContact[];
    };
    get_group_member_list: {
        members?: MilkyContact[];
    };
    get_friend_info: MilkyContact;
    get_group_info: MilkyContact;
    get_group_member_info: MilkyContact;
    [action: string]: unknown;
}
export type MilkyReply<Key extends string> = WireReply<MilkyActions[Key] | null>;
export interface MilkyClient extends Client {
    info: MilkyContact;
    sendApi<Key extends string>(action: Key, params?: PacketBody): Promise<MilkyReply<Key>>;
    getFriendMap(): Promise<Map<ID, ContactInfo>>;
    getGroupMap(): Promise<Map<ID, ContactInfo>>;
    get_impl_info(): Promise<MilkyReply<"get_impl_info">>;
    accept_friend_request(uid?: ID): Promise<MilkyReply<string>>;
    reject_friend_request: MilkyClient["accept_friend_request"];
    accept_group_invitation(group?: ID, seq?: ID): Promise<MilkyReply<string>>;
    reject_group_invitation: MilkyClient["accept_group_invitation"];
    accept_group_request(seq: ID | undefined, kind: string, group?: ID): Promise<MilkyReply<string>>;
    reject_group_request: MilkyClient["accept_group_request"];
}
export interface MilkyContext extends ContactInfo {
    bot: MilkyClient;
    self_id: ID;
    message_scene?: string;
    peer_id?: ID;
    message_seq?: ID | ID[] | undefined;
    start_message_seq?: ID | undefined;
    limit?: number | undefined;
}
export type ExecOptions = {
    logSuccess?: string;
    logFail?: string;
    logUin?: ID;
    silent?: boolean;
};
export interface SegmentData extends PacketBody {
    text?: string;
    face_id?: ID;
    temp_url?: string;
    url?: string;
    file_path?: string;
    forward_id?: ID;
    emoji_id?: ID;
    summary?: string;
    file_id?: string;
    file_name?: string;
    file_size?: number;
}
export type MilkySegments = WireElement<SegmentData>[];
export interface MilkyPacket {
    event_type: string;
    self_id?: ID;
    data?: Partial<MilkyEvent>;
}
export interface MilkyEvent extends FrameworkEvent {
    raw: MilkyPacket;
    event_type: string;
    self_id: ID;
    bot: MilkyClient;
    segments?: MilkySegments;
    duration: number;
    sender_id?: ID;
    initiator_uid?: ID;
    operator_id?: ID;
    file_size?: number;
    file_name?: string;
    file_id?: string;
    flag?: ID | undefined;
}
export interface ForwardItem extends Partial<MessageElement> {
    message?: Sendable;
    user_id?: ID | undefined;
    uin?: ID;
    nickname?: string | undefined;
    sender_name?: string;
}
export interface MilkyForwardEntry {
    user_id: number;
    uin: string;
    nickname: string;
    sender_name: string;
    segments: WireElement[];
    message: WireElement[];
    avatar_url: string;
    time: number;
}
export type FileArgument = FileInput | {
    type: "Buffer";
    data: number[];
};
interface MethodArgs {
    send_private_msg: [ID, Sendable];
    send_group_msg: [ID, Sendable];
    send_private_forward_msg: [ID, ForwardItem[]];
    sendFriendForwardMsg: [ID, ForwardItem[]];
    send_group_forward_msg: [ID, ForwardItem[]];
    sendGroupForwardMsg: [ID, ForwardItem[]];
    pickFriend: [ID];
    pickGroup: [ID];
    pickMember: [ID, ID];
    getFriendMap: [];
    getGroupMap: [];
    getMemberMap: [ID];
    get_friend_list: [];
    get_friend_info: [ID];
    get_group_list: [];
    get_group_info: [ID];
    get_group_member_list: [ID];
    get_group_member_info: [ID, ID];
    get_impl_info: [];
    get_user_profile: [ID];
    set_bio: [string];
    send_friend_nudge: [ID];
    send_group_nudge: [ID, ID];
    send_group_message_reaction: [ID, ID, string, boolean?];
    set_group_essence_message: [ID, ID, boolean?];
    get_group_essence_messages: [ID, number?, number?];
    send_group_announcement: [ID, string, string?];
    get_group_announcements: [ID];
    accept_friend_request: [ID, boolean?];
    reject_friend_request: [ID, boolean?, string?];
    accept_group_request: [ID, string, ID, boolean?];
    reject_group_request: [ID, string, ID, boolean?, string?];
    accept_group_invitation: [ID, ID];
    reject_group_invitation: [ID, ID];
    recall_group_message: [ID, ID];
    recall_private_message: [ID, ID];
    delete_msg: [ID];
    get_msg: [Scene, ID, ID];
    get_history_messages: [Scene, ID, ID, number?];
    mark_message_as_read: [Scene, ID, ID];
    set_group_name: [ID, string];
    set_group_card: [ID, ID, string];
    set_group_admin: [ID, ID, boolean?];
    set_group_special_title: [ID, ID, string];
    set_group_ban: [ID, ID, number?];
    set_group_whole_ban: [ID, boolean?];
    set_group_kick: [ID, ID];
    set_group_leave: [ID];
    send_like: [ID, number?];
    delete_friend: [ID];
    upload_group_file: [ID, FileArgument, string?, string?];
    delete_group_file: [ID, string];
    get_group_files: [ID, string?];
    create_group_folder: [ID, string];
    delete_group_folder: [ID, string];
}
export type MilkyMethods = {
    [Key in keyof MethodArgs]: (...args: MethodArgs[Key]) => unknown;
};
export {};
