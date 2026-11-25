package de.roombook.web;

import de.roombook.domain.Equipment;

import java.util.EnumSet;
import java.util.Set;

public class RoomForm {
    private String name;
    private Long locationId;
    private Integer capacity;
    private Set<Equipment> equipment = EnumSet.noneOf(Equipment.class);
    private boolean accessible;

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public Long getLocationId() { return locationId; }
    public void setLocationId(Long locationId) { this.locationId = locationId; }
    public Integer getCapacity() { return capacity; }
    public void setCapacity(Integer capacity) { this.capacity = capacity; }
    public Set<Equipment> getEquipment() { return equipment; }
    public void setEquipment(Set<Equipment> equipment) { this.equipment = equipment; }
    public boolean isAccessible() { return accessible; }
    public void setAccessible(boolean accessible) { this.accessible = accessible; }
}
