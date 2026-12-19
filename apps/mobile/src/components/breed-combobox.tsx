import { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { Brand, FontFamily } from "@/constants/theme";
import { breedsForSpecies } from "@/domain/breeds";
import type { CommunitySpecies } from "@/domain/community";

interface BreedComboboxProps {
  value: string;
  species: CommunitySpecies;
  hasError?: boolean;
  onChange: (value: string) => void;
}

/** Type-or-select breed input with suggestions filtered by species. */
export function BreedCombobox({
  value,
  species,
  hasError = false,
  onChange,
}: BreedComboboxProps) {
  const [open, setOpen] = useState(false);
  const normalized = value.trim().toLowerCase();
  const matches = breedsForSpecies(species).filter((breed) =>
    normalized ? breed.toLowerCase().includes(normalized) : true,
  );

  return (
    <View>
      <TextInput
        value={value}
        onChangeText={(next) => {
          onChange(next);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder={`Type or select a ${species} breed`}
        placeholderTextColor={Brand.ink55}
        style={[styles.input, hasError ? styles.inputError : null]}
        autoCapitalize="words"
        maxLength={60}
      />

      {open ? (
        <View style={styles.menu}>
          <ScrollView
            style={styles.menuScroll}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}
          >
            {matches.length > 0 ? (
              matches.map((breed) => (
                <Pressable
                  key={breed}
                  accessibilityRole="button"
                  accessibilityLabel={`Select ${breed}`}
                  onPress={() => {
                    onChange(breed);
                    setOpen(false);
                  }}
                  style={({ pressed }) => [
                    styles.option,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.optionText}>{breed}</Text>
                </Pressable>
              ))
            ) : (
              <Text style={styles.empty}>
                No match — keep typing to use &quot;{value.trim()}&quot;.
              </Text>
            )}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.7 },
  input: {
    minHeight: 46,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FontFamily.sans,
    fontSize: 13.5,
    color: Brand.ink,
  },
  inputError: {
    borderColor: "rgba(180,70,47,0.55)",
    backgroundColor: "rgba(180,70,47,0.04)",
  },
  menu: {
    marginTop: 6,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.paper,
    overflow: "hidden",
  },
  menuScroll: {
    maxHeight: 180,
  },
  option: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Brand.line,
  },
  optionText: {
    fontFamily: FontFamily.sans,
    fontSize: 13,
    color: Brand.ink,
  },
  empty: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FontFamily.sans,
    fontSize: 12,
    lineHeight: 17,
    color: Brand.ink55,
  },
});
