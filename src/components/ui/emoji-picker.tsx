import EmojiPicker, {
  EmojiStyle,
  Theme as EmojiTheme,
} from "emoji-picker-react";
import { getEmojiUrl } from "./emoji";

export function AvatarPicker(props: {
  onEmojiClick: (emojiId: string) => void;
}) {
  return (
    <EmojiPicker
      width={"100%"}
      lazyLoadEmojis
      theme={EmojiTheme.AUTO}
      emojiStyle={EmojiStyle.APPLE}
      getEmojiUrl={(unified, style) => getEmojiUrl(unified, style)}
      onEmojiClick={(e) => {
        props.onEmojiClick(e.unified);
      }}
    />
  );
}
